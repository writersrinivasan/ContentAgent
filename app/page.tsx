"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import PipelineDiagram from "@/components/PipelineDiagram";
import RunControls from "@/components/RunControls";
import StreamLog from "@/components/StreamLog";
import ResultsPanel from "@/components/ResultsPanel";
import ChatAssistant from "@/components/ChatAssistant";
import type {
  Engine,
  LogEntry,
  NodeStatus,
  ResearchBrief,
  ReviewResult,
  RepurposedAssets,
} from "@/lib/schemas";

type Availability = Record<Engine, boolean>;
type RunStatus = "idle" | "running" | "done" | "error";

type SseEnvelope =
  | { type: "log"; entry: LogEntry }
  | { type: "state"; node: string; data: Record<string, unknown> }
  | { type: "done" }
  | { type: "error"; message: string };

const EMPTY_NODE_STATES: Record<string, NodeStatus> = {
  research: "idle",
  write: "idle",
  review: "idle",
  repurpose: "idle",
};

export default function Home() {
  const [topic, setTopic] = useState("");
  const [engine, setEngine] = useState<Engine>("phi3.5");
  const [availability, setAvailability] = useState<Availability>({
    "phi3.5": false,
    claude: false,
    groq: false,
  });

  const [runStatus, setRunStatus] = useState<RunStatus>("idle");
  const [nodeStates, setNodeStates] = useState<Record<string, NodeStatus>>(EMPTY_NODE_STATES);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [errorMessage, setErrorMessage] = useState<string>();

  const [researchBrief, setResearchBrief] = useState<ResearchBrief>();
  const [draft, setDraft] = useState<string>();
  const [reviewFeedback, setReviewFeedback] = useState<ReviewResult>();
  const [revisionCount, setRevisionCount] = useState(0);
  const [finalContent, setFinalContent] = useState<string>();
  const [repurposed, setRepurposed] = useState<RepurposedAssets>();

  const runIdRef = useRef(0);

  const refreshAvailability = useCallback(async () => {
    try {
      const res = await fetch("/api/engines");
      if (res.ok) setAvailability(await res.json());
    } catch {
      // best-effort — engine badges just stay at their last known state
    }
  }, []);

  useEffect(() => {
    refreshAvailability();
    const id = setInterval(refreshAvailability, 10000);
    return () => clearInterval(id);
  }, [refreshAvailability]);

  function handleEnvelope(envelope: SseEnvelope) {
    if (envelope.type === "log") {
      const entry = envelope.entry;
      setLog((l) => [...l, entry]);
      setNodeStates((s) => ({ ...s, [entry.node]: entry.status === "running" ? "running" : "done" }));
      return;
    }
    if (envelope.type === "state") {
      const data = envelope.data as {
        researchBrief?: ResearchBrief;
        draft?: string;
        reviewFeedback?: ReviewResult;
        revisionCount?: number;
        finalContent?: string;
        repurposed?: RepurposedAssets;
      };
      if (data.researchBrief) setResearchBrief(data.researchBrief);
      if (data.draft) setDraft(data.draft);
      if (data.reviewFeedback) setReviewFeedback(data.reviewFeedback);
      if (typeof data.revisionCount === "number") setRevisionCount(data.revisionCount);
      if (data.finalContent) setFinalContent(data.finalContent);
      if (data.repurposed) setRepurposed(data.repurposed);
      return;
    }
    if (envelope.type === "error") {
      setErrorMessage(envelope.message);
      setRunStatus("error");
      setNodeStates((s) => {
        const runningEntry = Object.entries(s).find(([, v]) => v === "running");
        return runningEntry ? { ...s, [runningEntry[0]]: "error" } : s;
      });
      return;
    }
    if (envelope.type === "done") {
      setRunStatus((s) => (s === "error" ? s : "done"));
    }
  }

  async function run() {
    if (!topic.trim() || runStatus === "running") return;

    const myRunId = ++runIdRef.current;
    setRunStatus("running");
    setNodeStates(EMPTY_NODE_STATES);
    setLog([]);
    setErrorMessage(undefined);
    setResearchBrief(undefined);
    setDraft(undefined);
    setReviewFeedback(undefined);
    setRevisionCount(0);
    setFinalContent(undefined);
    setRepurposed(undefined);

    try {
      const res = await fetch("/api/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, engine }),
      });

      if (!res.ok || !res.body) {
        const errBody = await res.json().catch(() => ({}) as { error?: string });
        throw new Error(errBody.error || `Request failed (${res.status}).`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (myRunId !== runIdRef.current) return; // a newer run superseded this one

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const part of parts) {
          const dataLine = part.split("\n").find((l) => l.startsWith("data: "));
          if (!dataLine) continue;
          handleEnvelope(JSON.parse(dataLine.slice(6)) as SseEnvelope);
        }
      }
    } catch (err) {
      if (myRunId !== runIdRef.current) return;
      setErrorMessage(err instanceof Error ? err.message : String(err));
      setRunStatus("error");
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10">
      <header className="space-y-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-300">
          LangChain + LangGraph demo
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-50 sm:text-4xl">Content Agent Studio</h1>
        <p className="max-w-2xl text-sm text-slate-400">
          A real multi-agent LangGraph pipeline — Research Agent → Writer Agent → Reviewer Agent → Repurposing
          Agent, with the Reviewer able to send a draft back to the Writer before it&apos;s approved. Same
          workflow shape as the workshop&apos;s Day 1 Mini Capstone, running live against whichever model you pick
          below.
        </p>
      </header>

      <RunControls
        topic={topic}
        setTopic={setTopic}
        engine={engine}
        setEngine={setEngine}
        availability={availability}
        onRun={run}
        running={runStatus === "running"}
      />

      {errorMessage && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {errorMessage}
        </div>
      )}

      <section className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 pb-16 backdrop-blur">
        <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-500">Agent Pipeline</h2>
        <PipelineDiagram nodeStates={nodeStates} revisionCount={revisionCount} />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Live Agent Stream</h2>
          <StreamLog entries={log} />
        </div>
        <div>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Results</h2>
          <ResultsPanel
            researchBrief={researchBrief}
            draft={draft}
            reviewFeedback={reviewFeedback}
            finalContent={finalContent}
            repurposed={repurposed}
          />
        </div>
      </section>

      <footer className="mt-4 border-t border-slate-900 pt-6 text-xs text-slate-600">
        Phi 3.5 runs locally via Ollama and is only reachable while this app runs on your machine
        (<code className="text-slate-500">npm run dev</code>). On a Vercel deployment, use Claude or Groq — Vercel
        can&apos;t reach your laptop&apos;s Ollama unless you tunnel it and set <code className="text-slate-500">OLLAMA_URL</code>.
      </footer>

      <ChatAssistant
        engine={engine}
        context={{ topic, researchBrief, draft, reviewFeedback, finalContent, repurposed }}
      />
    </main>
  );
}
