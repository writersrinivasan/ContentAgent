"use client";

import { Fragment } from "react";
import { motion } from "framer-motion";
import type { NodeStatus } from "@/lib/schemas";

const NODES: { key: string; label: string; hint: string }[] = [
  { key: "research", label: "Research Agent", hint: "Topic -> research brief" },
  { key: "write", label: "Writer Agent", hint: "Brief -> draft" },
  { key: "review", label: "Reviewer Agent", hint: "Draft -> approve / revise" },
  { key: "repurpose", label: "Repurposing Agent", hint: "Final -> platform assets" },
];

const STATUS_STYLES: Record<NodeStatus, string> = {
  idle: "border-slate-800 bg-slate-900/60 text-slate-500",
  running: "border-violet-400/70 bg-violet-500/10 text-violet-100 shadow-[0_0_28px_rgba(167,139,250,0.35)]",
  done: "border-emerald-400/50 bg-emerald-500/10 text-emerald-100",
  error: "border-rose-400/60 bg-rose-500/10 text-rose-100",
};

export default function PipelineDiagram({
  nodeStates,
  revisionCount,
}: {
  nodeStates: Record<string, NodeStatus>;
  revisionCount: number;
}) {
  return (
    <div className="relative pb-10">
      <div className="flex items-stretch">
        {NODES.map((node, i) => {
          const status = nodeStates[node.key] ?? "idle";
          return (
            <Fragment key={node.key}>
              <motion.div
                animate={{ scale: status === "running" ? 1.03 : 1 }}
                transition={{ duration: 0.25 }}
                className={`flex-1 rounded-2xl border p-4 transition-colors duration-300 ${STATUS_STYLES[status]}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider opacity-60">
                    Agent {i + 1}
                  </span>
                  <StatusDot status={status} />
                </div>
                <div className="mt-2 text-sm font-semibold">{node.label}</div>
                <div className="mt-1 text-xs opacity-60">{node.hint}</div>
              </motion.div>
              {i < NODES.length - 1 && (
                <ArrowRight className="mx-1.5 w-6 shrink-0 self-center" active={status === "done"} />
              )}
            </Fragment>
          );
        })}
      </div>

      {/* Loop-back arrow: Reviewer -> Writer (approximately under those two cards) */}
      <svg
        className="pointer-events-none absolute left-0 right-0 top-full h-9 w-full"
        viewBox="0 0 100 20"
        preserveAspectRatio="none"
      >
        <path
          d="M 65 0 C 65 15, 36 15, 36 0"
          fill="none"
          stroke={nodeStates.write === "running" && revisionCount > 0 ? "#a78bfa" : "#3a3d55"}
          strokeWidth="0.6"
          strokeDasharray="2 1.6"
          vectorEffect="non-scaling-stroke"
        />
        <polygon points="34,1 39,1 36.5,4.5" fill={nodeStates.write === "running" && revisionCount > 0 ? "#a78bfa" : "#3a3d55"} />
      </svg>
      <div className="absolute left-0 right-0 top-full mt-9 text-center text-xs text-slate-600">
        {revisionCount > 0
          ? `Reviewer sent this back for revision ${revisionCount} time(s) (max 2) before letting it through.`
          : "Reviewer can send drafts back to the Writer before approving them for repurposing — a real conditional edge, not a fixed pipeline."}
      </div>
    </div>
  );
}

function StatusDot({ status }: { status: NodeStatus }) {
  const color =
    status === "running"
      ? "bg-violet-400 animate-pulse"
      : status === "done"
      ? "bg-emerald-400"
      : status === "error"
      ? "bg-rose-400"
      : "bg-slate-700";
  return <span className={`h-2 w-2 rounded-full ${color}`} />;
}

function ArrowRight({ active, className }: { active: boolean; className?: string }) {
  const color = active ? "#34d399" : "#3a3d55";
  return (
    <svg viewBox="0 0 20 20" className={className}>
      <line x1="1" y1="10" x2="14" y2="10" stroke={color} strokeWidth="1.5" />
      <polygon points="13,6 19,10 13,14" fill={color} />
    </svg>
  );
}
