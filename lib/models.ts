import { ChatOllama } from "@langchain/ollama";
import { ChatAnthropic } from "@langchain/anthropic";
import { ChatGroq } from "@langchain/groq";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { Engine } from "./schemas";

export const OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434";
export const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "phi3.5";
export const GROQ_MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
export const CLAUDE_MODEL = "claude-opus-5";

/**
 * One factory, three providers behind LangChain's shared BaseChatModel
 * interface — this is the part of the demo that shows the team what
 * "model-agnostic" actually buys you: every graph node below calls
 * `model.invoke(...)` without caring which of these three it got.
 */
export function getChatModel(engine: Engine, { json = false }: { json?: boolean } = {}): BaseChatModel {
  switch (engine) {
    case "phi3.5":
      return new ChatOllama({
        model: OLLAMA_MODEL,
        baseUrl: OLLAMA_URL,
        format: json ? "json" : undefined,
      });

    case "claude":
      if (!process.env.ANTHROPIC_API_KEY) {
        throw new Error("ANTHROPIC_API_KEY is not set — the Claude engine is unavailable.");
      }
      return new ChatAnthropic({
        model: CLAUDE_MODEL,
        apiKey: process.env.ANTHROPIC_API_KEY,
        // Deliberately no `temperature` — Claude Opus 5 rejects non-default
        // sampling params (temperature/top_p/top_k) with a 400.
      });

    case "groq":
      if (!process.env.GROQ_API_KEY) {
        throw new Error("GROQ_API_KEY is not set — the Groq engine is unavailable.");
      }
      return new ChatGroq({
        model: GROQ_MODEL,
        apiKey: process.env.GROQ_API_KEY,
        ...(json ? { response_format: { type: "json_object" } } : {}),
      });
  }
}

export async function isOllamaReachable(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${OLLAMA_URL}/api/tags`, { signal: controller.signal });
    clearTimeout(timeout);
    return res.ok;
  } catch {
    return false;
  }
}

export async function engineAvailability() {
  return {
    "phi3.5": await isOllamaReachable(),
    claude: Boolean(process.env.ANTHROPIC_API_KEY),
    groq: Boolean(process.env.GROQ_API_KEY),
  };
}
