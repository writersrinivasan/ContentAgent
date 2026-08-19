"use client";

import { useState } from "react";
import type { ResearchBrief, ReviewResult, RepurposedAssets } from "@/lib/schemas";

type Tab = "brief" | "draft" | "review" | "final" | "repurposed";

export default function ResultsPanel({
  researchBrief,
  draft,
  reviewFeedback,
  finalContent,
  repurposed,
}: {
  researchBrief?: ResearchBrief;
  draft?: string;
  reviewFeedback?: ReviewResult;
  finalContent?: string;
  repurposed?: RepurposedAssets;
}) {
  const [tab, setTab] = useState<Tab>("brief");

  const tabs: { key: Tab; label: string; available: boolean }[] = [
    { key: "brief", label: "Research Brief", available: !!researchBrief },
    { key: "draft", label: "Draft", available: !!draft },
    { key: "review", label: "Review", available: !!reviewFeedback },
    { key: "final", label: "Final Content", available: !!finalContent },
    { key: "repurposed", label: "Repurposed Assets", available: !!repurposed },
  ];

  const activeAvailable = tabs.find((t) => t.key === tab)?.available;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 backdrop-blur">
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            disabled={!t.available}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === t.key
                ? "bg-violet-500/20 text-violet-100"
                : t.available
                ? "text-slate-400 hover:text-slate-200"
                : "cursor-not-allowed text-slate-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-4 text-sm text-slate-300">
        {!activeAvailable && <p className="text-slate-600">Not generated yet — run the pipeline.</p>}

        {tab === "brief" && researchBrief && (
          <div className="space-y-3">
            <Field label="Audience" value={researchBrief.audience} />
            <ListField label="Key Insights" items={researchBrief.keyInsights} />
            <ListField label="Content Angles" items={researchBrief.contentAngles} />
            <ListField label="Recommended Structure" items={researchBrief.recommendedStructure} />
            <ListField label="Sources" items={researchBrief.sources} empty="None — local model has no live search" />
          </div>
        )}

        {tab === "draft" && draft && <p className="whitespace-pre-wrap leading-relaxed">{draft}</p>}

        {tab === "review" && reviewFeedback && (
          <div className="space-y-3">
            <div
              className={`inline-flex rounded-lg px-3 py-1 text-xs font-semibold ${
                reviewFeedback.approved ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"
              }`}
            >
              {reviewFeedback.approved ? "Approved" : "Sent back for revision"}
            </div>
            <p>{reviewFeedback.summary}</p>
            {reviewFeedback.issues.length > 0 && (
              <ul className="space-y-1 text-slate-400">
                {reviewFeedback.issues.map((issue, i) => (
                  <li key={i}>
                    <span className="font-semibold text-slate-300">[{issue.dimension}]</span> {issue.note}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {tab === "final" && finalContent && <p className="whitespace-pre-wrap leading-relaxed">{finalContent}</p>}

        {tab === "repurposed" && repurposed && (
          <div className="grid gap-4 md:grid-cols-2">
            <Card label="LinkedIn" text={repurposed.linkedin} />
            <Card label="X (Twitter)" text={repurposed.x} />
            <Card label="Instagram Caption" text={repurposed.instagramCaption} />
            <Card label="Email Newsletter" text={repurposed.emailNewsletter} />
            <Card label="YouTube Description" text={repurposed.youtubeDescription} />
          </div>
        )}
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      <div className="mt-1">{value}</div>
    </div>
  );
}

function ListField({ label, items, empty }: { label: string; items: string[]; empty?: string }) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      {items.length === 0 ? (
        <div className="mt-1 text-slate-600">{empty ?? "None"}</div>
      ) : (
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Card({ label, text }: { label: string; text: string }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
      <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      <p className="mt-1 whitespace-pre-wrap text-slate-300">{text}</p>
    </div>
  );
}
