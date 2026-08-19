import { SystemMessage, HumanMessage, AIMessage, type BaseMessage } from "@langchain/core/messages";
import { getChatModel } from "@/lib/models";
import { messageText } from "@/lib/llmJson";
import { buildChatSystemPrompt, type ChatContext } from "@/lib/chatPrompt";
import { EngineSchema } from "@/lib/schemas";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

type SseEnvelope = { type: "token"; text: string } | { type: "done" } | { type: "error"; message: string };

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const messages: ChatMessage[] = Array.isArray(body?.messages)
    ? body.messages.filter(
        (m: unknown): m is ChatMessage =>
          typeof m === "object" &&
          m !== null &&
          (("role" in m && (m as ChatMessage).role === "user") || (m as ChatMessage).role === "assistant") &&
          typeof (m as ChatMessage).content === "string"
      )
    : [];
  const engineParse = EngineSchema.safeParse(body?.engine);
  const engine = engineParse.success ? engineParse.data : "phi3.5";
  const context: ChatContext | undefined = body?.context;

  if (messages.length === 0) {
    return new Response(JSON.stringify({ error: "At least one message is required." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const model = getChatModel(engine, { json: false });
  const systemPrompt = buildChatSystemPrompt(context);
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      const send = (envelope: SseEnvelope) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(envelope)}\n\n`));
        } catch {
          // controller already closed (client disconnected)
        }
      };
      const finish = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          // already closed
        }
      };

      try {
        const langchainMessages: BaseMessage[] = [
          new SystemMessage(systemPrompt),
          ...messages.map((m) => (m.role === "user" ? new HumanMessage(m.content) : new AIMessage(m.content))),
        ];
        const chatStream = await model.stream(langchainMessages, { signal: req.signal });

        for await (const chunk of chatStream) {
          const text = messageText(chunk.content);
          if (text) send({ type: "token", text });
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
      // Client disconnected; req.signal (passed to model.stream above) stops
      // the in-flight call from our side. See app/api/run/route.ts for the
      // same pattern and its caveat about Ollama not always honoring it.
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
