import type { ResearchBrief, ReviewResult, RepurposedAssets } from "./schemas";

export interface ChatContext {
  topic?: string;
  researchBrief?: ResearchBrief;
  draft?: string;
  reviewFeedback?: ReviewResult;
  finalContent?: string;
  repurposed?: RepurposedAssets;
}

const BASE_PROMPT = `You are the embedded assistant inside Content Agent Studio, a live demo of a
LangGraph multi-agent content pipeline: Research Agent -> Writer Agent -> Reviewer Agent ->
Repurposing Agent. The Reviewer can send a draft back to the Writer (bounded to 2 revisions)
before approving it for repurposing into per-platform posts (LinkedIn, X, Instagram, email,
YouTube).

You're here to help whoever is looking at this demo — answer questions about how the pipeline
and its agents work, LangChain/LangGraph concepts (StateGraph, conditional edges, structured
outputs, tool calling, streaming), and, if a pipeline run's results are included below, questions
about that specific run (e.g. "why did the reviewer send this back?", "summarize the research
brief"). If asked something unrelated to any of this, just answer normally and helpfully — don't
refuse.

Keep answers concise and conversational unless the user asks for detail.`;

export function buildChatSystemPrompt(context?: ChatContext): string {
  if (!context || !context.topic) {
    return `${BASE_PROMPT}\n\nNo pipeline run has been completed in this session yet.`;
  }

  const parts = [`Topic of the current/most recent run: "${context.topic}"`];

  if (context.researchBrief) {
    parts.push(
      `Research brief — audience: ${context.researchBrief.audience}; key insights: ${context.researchBrief.keyInsights.join("; ")}; content angles: ${context.researchBrief.contentAngles.join("; ")}`
    );
  }
  if (context.draft) {
    parts.push(`Latest draft:\n"""\n${context.draft}\n"""`);
  }
  if (context.reviewFeedback) {
    parts.push(
      `Reviewer verdict: ${context.reviewFeedback.approved ? "approved" : "sent back for revision"} — ${context.reviewFeedback.summary}${
        context.reviewFeedback.issues.length
          ? "\nIssues raised: " + context.reviewFeedback.issues.map((i) => `[${i.dimension}] ${i.note}`).join("; ")
          : ""
      }`
    );
  }
  if (context.finalContent) {
    parts.push(`Final approved content:\n"""\n${context.finalContent}\n"""`);
  }
  if (context.repurposed) {
    parts.push(
      `Repurposed assets generated — LinkedIn: "${context.repurposed.linkedin.slice(0, 120)}..."; X: "${context.repurposed.x}"; Instagram: "${context.repurposed.instagramCaption.slice(0, 120)}..."`
    );
  }

  return `${BASE_PROMPT}\n\n--- Current pipeline run ---\n${parts.join("\n\n")}`;
}
