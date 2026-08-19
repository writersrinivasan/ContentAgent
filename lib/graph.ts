import { Annotation, StateGraph, START, END, writer, type LangGraphRunnableConfig } from "@langchain/langgraph";
import { getChatModel } from "./models";
import { generateStructured, generateText } from "./llmJson";
import {
  researchPrompt,
  writePrompt,
  reviewPrompt,
  repurposeLinkedInPrompt,
  repurposeXPrompt,
  repurposeInstagramPrompt,
  repurposeEmailPrompt,
  repurposeYouTubePrompt,
} from "./prompts";
import {
  ResearchBriefSchema,
  ReviewResultSchema,
  type ResearchBrief,
  type ReviewResult,
  type RepurposedAssets,
  type Engine,
  type LogEntry,
} from "./schemas";

const MAX_REVISIONS = 2;

const PipelineAnnotation = Annotation.Root({
  topic: Annotation<string>,
  engine: Annotation<Engine>,
  researchBrief: Annotation<ResearchBrief | undefined>,
  draft: Annotation<string | undefined>,
  reviewFeedback: Annotation<ReviewResult | undefined>,
  revisionCount: Annotation<number>({ reducer: (_prev, next) => next, default: () => 0 }),
  finalContent: Annotation<string | undefined>,
  repurposed: Annotation<RepurposedAssets | undefined>,
  log: Annotation<LogEntry[]>({ reducer: (prev, next) => prev.concat(next), default: () => [] }),
});

type PipelineState = typeof PipelineAnnotation.State;

function emitRunning(node: LogEntry["node"], message: string) {
  const entry: LogEntry = { node, status: "running", message, timestamp: Date.now() };
  try {
    writer(entry);
  } catch {
    // writer() throws if invoked outside a .stream() run (e.g. a direct
    // .invoke() call in a test) — real-time "running" events are a nicety,
    // not load-bearing, so a missing writer context is safe to ignore.
  }
}

async function researchNode(
  state: PipelineState,
  config: LangGraphRunnableConfig
): Promise<Partial<PipelineState>> {
  emitRunning("research", `Researching "${state.topic}"...`);
  const model = getChatModel(state.engine, { json: true });
  const researchBrief = await generateStructured(
    model,
    researchPrompt(state.topic),
    ResearchBriefSchema,
    config.signal
  );
  return {
    researchBrief,
    log: [
      {
        node: "research",
        status: "done",
        message: `Found ${researchBrief.keyInsights.length} key insights and ${researchBrief.contentAngles.length} content angles.`,
        timestamp: Date.now(),
      },
    ],
  };
}

async function writeNode(
  state: PipelineState,
  config: LangGraphRunnableConfig
): Promise<Partial<PipelineState>> {
  if (!state.researchBrief) throw new Error("writeNode requires a research brief.");
  const revising = Boolean(state.reviewFeedback && !state.reviewFeedback.approved);
  emitRunning("write", revising ? "Revising draft based on reviewer feedback..." : "Writing first draft...");
  const model = getChatModel(state.engine, { json: false });
  const draft = await generateText(
    model,
    writePrompt(state.topic, state.researchBrief, state.reviewFeedback),
    config.signal
  );
  return {
    draft,
    log: [
      {
        node: "write",
        status: "done",
        message: `Drafted ${draft.split(/\s+/).filter(Boolean).length} words${revising ? " (revision)" : ""}.`,
        timestamp: Date.now(),
      },
    ],
  };
}

async function reviewNode(
  state: PipelineState,
  config: LangGraphRunnableConfig
): Promise<Partial<PipelineState>> {
  if (!state.draft) throw new Error("reviewNode requires a draft.");
  emitRunning("review", "Reviewing draft for accuracy, structure, and tone...");
  const model = getChatModel(state.engine, { json: true });
  const reviewFeedback = await generateStructured(
    model,
    reviewPrompt(state.topic, state.draft),
    ReviewResultSchema,
    config.signal
  );

  const revisionCount = reviewFeedback.approved ? state.revisionCount : state.revisionCount + 1;
  const forced = !reviewFeedback.approved && revisionCount >= MAX_REVISIONS;
  const finalContent = reviewFeedback.approved || forced ? state.draft : undefined;

  const message = reviewFeedback.approved
    ? `Approved: ${reviewFeedback.summary}`
    : forced
    ? `Still not approved after ${revisionCount} revision(s) — proceeding anyway. ${reviewFeedback.summary}`
    : `Sent back for revision (${reviewFeedback.issues.length} issue(s)): ${reviewFeedback.summary}`;

  return {
    reviewFeedback,
    revisionCount,
    finalContent,
    log: [{ node: "review", status: "done", message, timestamp: Date.now() }],
  };
}

function routeAfterReview(state: PipelineState): "write" | "repurpose" {
  return state.finalContent ? "repurpose" : "write";
}

const REPURPOSE_TARGETS: {
  key: keyof RepurposedAssets;
  label: string;
  prompt: (topic: string, finalContent: string) => string;
}[] = [
  { key: "linkedin", label: "LinkedIn", prompt: repurposeLinkedInPrompt },
  { key: "x", label: "X (Twitter)", prompt: repurposeXPrompt },
  { key: "instagramCaption", label: "Instagram", prompt: repurposeInstagramPrompt },
  { key: "emailNewsletter", label: "Email newsletter", prompt: repurposeEmailPrompt },
  { key: "youtubeDescription", label: "YouTube description", prompt: repurposeYouTubePrompt },
];

/**
 * One focused plain-text call per platform rather than a single multi-field
 * JSON object — see the comment in prompts.ts for why. Sequential (not
 * parallel) since phi3.5 is one local model instance; concurrent calls would
 * just queue at the Ollama server anyway, with more chances to collide.
 */
async function repurposeNode(
  state: PipelineState,
  config: LangGraphRunnableConfig
): Promise<Partial<PipelineState>> {
  if (!state.finalContent) throw new Error("repurposeNode requires finalContent.");
  const model = getChatModel(state.engine, { json: false });

  const assets = {} as Record<keyof RepurposedAssets, string>;
  for (const target of REPURPOSE_TARGETS) {
    config.signal?.throwIfAborted();
    emitRunning("repurpose", `Repurposing for ${target.label}...`);
    const text = await generateText(model, target.prompt(state.topic, state.finalContent), config.signal);
    assets[target.key] = text || "(local model returned no content for this platform — try again)";
  }

  return {
    repurposed: assets as RepurposedAssets,
    log: [
      {
        node: "repurpose",
        status: "done",
        message: "Generated LinkedIn, X, Instagram, email, and YouTube assets.",
        timestamp: Date.now(),
      },
    ],
  };
}

/**
 * Research Agent -> Writer Agent -> Reviewer Agent -> Repurposing Agent,
 * with the reviewer able to loop content back to the writer (bounded to
 * MAX_REVISIONS) before it's allowed through to repurposing. Mirrors the
 * workshop's Day 1 Mini Capstone pipeline.
 */
export function buildContentPipeline() {
  const graph = new StateGraph(PipelineAnnotation)
    .addNode("research", researchNode)
    .addNode("write", writeNode)
    .addNode("review", reviewNode)
    .addNode("repurpose", repurposeNode)
    .addEdge(START, "research")
    .addEdge("research", "write")
    .addEdge("write", "review")
    .addConditionalEdges("review", routeAfterReview, { write: "write", repurpose: "repurpose" })
    .addEdge("repurpose", END);

  return graph.compile();
}
