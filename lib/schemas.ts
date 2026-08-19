import { z } from "zod";

export const EngineSchema = z.enum(["phi3.5", "claude", "groq"]);
export type Engine = z.infer<typeof EngineSchema>;

// Mirrors the workshop's Module 2.4 structured research-brief output.
export const ResearchBriefSchema = z.object({
  audience: z.string(),
  keyInsights: z.array(z.string()).min(1),
  contentAngles: z.array(z.string()).min(1),
  sources: z.array(z.string()),
  recommendedStructure: z.array(z.string()).min(1),
});
export type ResearchBrief = z.infer<typeof ResearchBriefSchema>;

// Mirrors Module 3.4's reviewer checklist.
export const ReviewResultSchema = z.object({
  approved: z.boolean(),
  issues: z.array(
    z.object({
      dimension: z.enum([
        "accuracy",
        "relevance",
        "structure",
        "grammar",
        "repetition",
        "tone",
        "missing_information",
      ]),
      note: z.string(),
    })
  ),
  summary: z.string(),
});
export type ReviewResult = z.infer<typeof ReviewResultSchema>;

// Mirrors Module 4.1's repurposing targets.
export const RepurposedAssetsSchema = z.object({
  linkedin: z.string(),
  x: z.string(),
  instagramCaption: z.string(),
  emailNewsletter: z.string(),
  youtubeDescription: z.string(),
});
export type RepurposedAssets = z.infer<typeof RepurposedAssetsSchema>;

export type NodeName = "research" | "write" | "review" | "repurpose";
export type NodeStatus = "idle" | "running" | "done" | "error";

export interface LogEntry {
  node: NodeName;
  status: NodeStatus;
  message: string;
  timestamp: number;
}

export interface PipelineResult {
  topic: string;
  engine: Engine;
  researchBrief?: ResearchBrief;
  draft?: string;
  reviewFeedback?: ReviewResult;
  revisionCount: number;
  finalContent?: string;
  repurposed?: RepurposedAssets;
}
