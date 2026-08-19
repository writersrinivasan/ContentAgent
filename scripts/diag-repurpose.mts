process.env.OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434";
process.env.OLLAMA_MODEL = process.env.OLLAMA_MODEL || "phi3.5";

import { getChatModel } from "../lib/models";
import { generateText } from "../lib/llmJson";
import {
  repurposeLinkedInPrompt,
  repurposeXPrompt,
  repurposeInstagramPrompt,
  repurposeEmailPrompt,
  repurposeYouTubePrompt,
} from "../lib/prompts";

const topic = "benefits of daily walking";
const finalContent =
  "Daily walking is a simple, low-cost habit with outsized benefits: it improves " +
  "cardiovascular health, boosts mood through endorphin release, and helps with weight " +
  "management. Even 20-30 minutes a day, most days of the week, is enough to see " +
  "measurable improvements in energy levels and long-term health outcomes.";

const targets = [
  { label: "LinkedIn", prompt: repurposeLinkedInPrompt },
  { label: "X", prompt: repurposeXPrompt },
  { label: "Instagram", prompt: repurposeInstagramPrompt },
  { label: "Email", prompt: repurposeEmailPrompt },
  { label: "YouTube", prompt: repurposeYouTubePrompt },
];

const model = getChatModel("phi3.5", { json: false });
const start = Date.now();
const elapsed = () => `${((Date.now() - start) / 1000).toFixed(1)}s`;

for (const target of targets) {
  console.log(`[${elapsed()}] calling ${target.label}...`);
  const text = await generateText(model, target.prompt(topic, finalContent));
  console.log(`[${elapsed()}] ${target.label} DONE (${text.length} chars): ${text.slice(0, 100).replace(/\n/g, " ")}...`);
}

console.log(`[${elapsed()}] all repurpose calls complete`);
