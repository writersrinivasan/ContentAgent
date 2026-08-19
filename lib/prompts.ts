import type { ResearchBrief, ReviewResult } from "./schemas";

export function researchPrompt(topic: string): string {
  return `You are a Content Research Agent. Given a topic, produce a research brief that a
writer will use to create content.

Topic: "${topic}"

Respond with ONLY a single JSON object, no markdown fences, no commentary, matching exactly
this shape:
{
  "audience": "who this content is for, one sentence",
  "keyInsights": ["3-6 concrete facts, stats, or angles, each one sentence"],
  "contentAngles": ["2-4 distinct angles this content could take"],
  "sources": ["URLs if you know real ones; otherwise an empty array — never invent a URL"],
  "recommendedStructure": ["3-6 section headings for the piece, in order"]
}`;
}

export function writePrompt(topic: string, brief: ResearchBrief, feedback?: ReviewResult): string {
  const revisionNote = feedback && !feedback.approved
    ? `\n\nA reviewer previously rejected a draft of this content with this feedback — address every point:\n${feedback.issues
        .map((i) => `- [${i.dimension}] ${i.note}`)
        .join("\n")}\nSummary: ${feedback.summary}`
    : "";

  return `You are a Content Writer Agent. Write a short article (roughly 150-250 words) on
this topic, using the research brief below. Follow the recommended structure as section
guidance (you don't need literal headings). Write plain prose only — no JSON, no markdown
fences, just the article text.

Topic: "${topic}"
Audience: ${brief.audience}
Key insights: ${brief.keyInsights.join("; ")}
Content angle: ${brief.contentAngles[0]}
Recommended structure: ${brief.recommendedStructure.join(" -> ")}${revisionNote}`;
}

export function reviewPrompt(topic: string, draft: string): string {
  return `You are a Content Reviewer Agent. Review this draft against these dimensions:
accuracy, relevance, structure, grammar, repetition, tone, missing_information.

Topic: "${topic}"
Draft:
"""
${draft}
"""

Be a reasonable, not pedantic, reviewer — approve solid drafts. Only reject for a real,
fixable problem (e.g. rambling, off-topic, actually confusing, or missing something the
topic clearly calls for).

Respond with ONLY a single JSON object, no markdown fences, no commentary, matching exactly
this shape:
{
  "approved": true or false,
  "issues": [{"dimension": "one of accuracy|relevance|structure|grammar|repetition|tone|missing_information", "note": "specific, actionable note"}],
  "summary": "one sentence overall verdict"
}
If approved is true, issues may be an empty array.`;
}

// Repurposing is split into one focused plain-text call per platform rather
// than a single 5-field JSON object. A small local model (phi3.5) reliably
// writes one good platform post per call, but reliably *drops* one or two
// keys when asked to fill out a 5-field JSON object in a single response —
// this mirrors the pattern the Writer Agent already uses successfully.
function repurposeHeader(topic: string, finalContent: string): string {
  return `You are a Content Repurposing Agent. Take this finished piece and repurpose it for
one platform, in that platform's typical tone and length. Write plain text only — no JSON,
no markdown fences, no commentary, just the post itself.

Topic: "${topic}"
Final content:
"""
${finalContent}
"""

`;
}

export function repurposeLinkedInPrompt(topic: string, finalContent: string): string {
  return repurposeHeader(topic, finalContent) + "Write a professional LinkedIn post, 3-6 short paragraphs.";
}

export function repurposeXPrompt(topic: string, finalContent: string): string {
  return repurposeHeader(topic, finalContent) + "Write a single post for X (Twitter), 280 characters or fewer.";
}

export function repurposeInstagramPrompt(topic: string, finalContent: string): string {
  return (
    repurposeHeader(topic, finalContent) +
    "Write an Instagram caption with 3-8 relevant hashtags at the end."
  );
}

export function repurposeEmailPrompt(topic: string, finalContent: string): string {
  return (
    repurposeHeader(topic, finalContent) +
    "Write a short newsletter blurb, 2-4 sentences, plus a one-line subject prefixed 'Subject: ' on its own first line."
  );
}

export function repurposeYouTubePrompt(topic: string, finalContent: string): string {
  return (
    repurposeHeader(topic, finalContent) +
    "Write a YouTube video description, 2-4 sentences, plus 3-5 hashtags at the end."
  );
}
