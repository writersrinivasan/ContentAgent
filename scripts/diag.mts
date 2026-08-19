process.env.OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434";
process.env.OLLAMA_MODEL = process.env.OLLAMA_MODEL || "phi3.5";

import { buildContentPipeline } from "../lib/graph";

const start = Date.now();
const graph = buildContentPipeline();
const elapsed = () => `${((Date.now() - start) / 1000).toFixed(1)}s`;

console.log(`[${elapsed()}] starting stream...`);

const stream = await graph.stream(
  { topic: "agentic AI in education", engine: "phi3.5", revisionCount: 0, log: [] },
  { streamMode: ["updates", "custom"] }
);

for await (const chunk of stream) {
  const [mode, payload] = chunk as [string, unknown];
  if (mode === "custom") {
    console.log(`[${elapsed()}] CUSTOM`, JSON.stringify(payload));
  } else {
    console.log(`[${elapsed()}] UPDATE node(s)=${Object.keys(payload as object).join(",")}`);
  }
}
console.log(`[${elapsed()}] stream complete`);
