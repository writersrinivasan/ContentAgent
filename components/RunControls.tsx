"use client";

import type { Engine } from "@/lib/schemas";

const ENGINES: { key: Engine; label: string; sub: string }[] = [
  { key: "phi3.5", label: "Phi 3.5", sub: "Local (Ollama)" },
  { key: "claude", label: "Claude", sub: "Cloud" },
  { key: "groq", label: "Groq", sub: "Cloud" },
];

export default function RunControls({
  topic,
  setTopic,
  engine,
  setEngine,
  availability,
  onRun,
  running,
}: {
  topic: string;
  setTopic: (v: string) => void;
  engine: Engine;
  setEngine: (v: Engine) => void;
  availability: Record<Engine, boolean>;
  onRun: () => void;
  running: boolean;
}) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 backdrop-blur">
      <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">Topic</label>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row">
        <input
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !running && onRun()}
          placeholder="e.g. Agentic AI in Education"
          className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-violet-400 focus:outline-none"
        />
        <button
          onClick={onRun}
          disabled={running || !topic.trim()}
          className="shrink-0 rounded-xl bg-violet-500 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {running ? "Running..." : "Run Pipeline"}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {ENGINES.map((e) => {
          const available = availability[e.key];
          const selected = engine === e.key;
          return (
            <button
              key={e.key}
              onClick={() => setEngine(e.key)}
              disabled={running}
              title={available ? undefined : `${e.label} is not configured/reachable`}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs transition disabled:cursor-not-allowed ${
                selected
                  ? "border-violet-400 bg-violet-500/10 text-violet-100"
                  : "border-slate-800 text-slate-400 hover:border-slate-600"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${available ? "bg-emerald-400" : "bg-slate-600"}`} />
              <span className="font-semibold">{e.label}</span>
              <span className="opacity-60">{e.sub}</span>
              {!available && <span className="text-rose-400">unavailable</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
