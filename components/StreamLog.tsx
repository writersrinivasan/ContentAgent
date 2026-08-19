"use client";

import { useEffect, useRef } from "react";
import type { LogEntry } from "@/lib/schemas";

const NODE_LABEL: Record<string, string> = {
  research: "Research",
  write: "Writer",
  review: "Reviewer",
  repurpose: "Repurposer",
};

export default function StreamLog({ entries }: { entries: LogEntry[] }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: "smooth" });
  }, [entries.length]);

  return (
    <div
      ref={ref}
      className="h-72 overflow-y-auto rounded-2xl border border-slate-800 bg-slate-950/80 p-4 font-mono text-xs leading-relaxed"
    >
      {entries.length === 0 && <p className="text-slate-600">Agent activity will stream here in real time...</p>}
      {entries.map((entry, i) => (
        <div key={i} className="mb-1.5 flex gap-2">
          <span className="shrink-0 text-slate-600">{new Date(entry.timestamp).toLocaleTimeString()}</span>
          <span
            className={`shrink-0 font-semibold ${
              entry.status === "done"
                ? "text-emerald-400"
                : entry.status === "error"
                ? "text-rose-400"
                : "text-violet-400"
            }`}
          >
            [{NODE_LABEL[entry.node] ?? entry.node}]
          </span>
          <span className="text-slate-300">{entry.message}</span>
        </div>
      ))}
    </div>
  );
}
