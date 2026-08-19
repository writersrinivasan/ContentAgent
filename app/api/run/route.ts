import { buildContentPipeline } from "@/lib/graph";
import { EngineSchema, type LogEntry } from "@/lib/schemas";

// Best-effort: the actual ceiling depends on your Vercel plan (Hobby caps
// well below this). A multi-agent phi3.5-on-CPU run can take minutes, which
// is exactly why phi3.5 is meant to be run via `npm run dev`, not deployed.
export const maxDuration = 300;
export const dynamic = "force-dynamic";

type SseEnvelope =
  | { type: "log"; entry: LogEntry }
  | { type: "state"; node: string; data: Record<string, unknown> }
  | { type: "done" }
  | { type: "error"; message: string };

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const topic = typeof body?.topic === "string" ? body.topic.trim() : "";
  const engineParse = EngineSchema.safeParse(body?.engine);
  const engine = engineParse.success ? engineParse.data : "phi3.5";

  if (!topic) {
    return new Response(JSON.stringify({ error: "A topic is required." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const graph = buildContentPipeline();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      const send = (envelope: SseEnvelope) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(envelope)}\n\n`));
        } catch {
          // Controller already closed (client disconnected) — nothing to do.
        }
      };
      const finish = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          // Already closed by the runtime (e.g. on client disconnect) — fine.
        }
      };

      try {
        // req.signal fires when the client disconnects. Without wiring it
        // through, a closed browser tab (or a client-side timeout) leaves
        // the graph — and every phi3.5 call still in flight — running
        // orphaned server-side, competing with future requests for Ollama's
        // single-request queue indefinitely.
        const runStream = await graph.stream(
          { topic, engine, revisionCount: 0, log: [] },
          { streamMode: ["updates", "custom"], signal: req.signal }
        );

        for await (const chunk of runStream) {
          const [mode, payload] = chunk as [string, unknown];

          if (mode === "custom") {
            send({ type: "log", entry: payload as LogEntry });
            continue;
          }

          if (mode === "updates") {
            const updates = payload as Record<string, Record<string, unknown>>;
            for (const [nodeName, partial] of Object.entries(updates)) {
              const { log, ...data } = partial;
              if (Array.isArray(log)) {
                for (const entry of log) send({ type: "log", entry: entry as LogEntry });
              }
              send({ type: "state", node: nodeName, data });
            }
          }
        }

        send({ type: "done" });
      } catch (err) {
        if (!req.signal.aborted) {
          send({ type: "error", message: err instanceof Error ? err.message : String(err) });
        }
      } finally {
        finish();
      }
    },
    cancel() {
      // Client disconnected before the stream finished. req.signal (passed
      // into graph.stream above) is what actually stops the in-flight run;
      // this just prevents further enqueue attempts on a dead controller.
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
