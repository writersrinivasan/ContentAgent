import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { z } from "zod";

export function messageText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === "object" && part && "text" in part ? String((part as { text: unknown }).text) : ""))
      .join("");
  }
  return "";
}

function extractJson(raw: string): unknown {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : raw;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  const jsonSlice = start !== -1 && end !== -1 ? candidate.slice(start, end + 1) : candidate;
  return JSON.parse(jsonSlice);
}

/**
 * Prompts a chat model for JSON matching `schema`, validates with Zod, and
 * retries on either a JSON-parse failure or a schema mismatch. Small local
 * models (phi3.5 especially) reliably produce syntactically valid JSON but
 * not reliably the *complete* shape asked for — this absorbs that without
 * the caller needing to handle retries itself.
 */
export async function generateStructured<T extends z.ZodTypeAny>(
  model: BaseChatModel,
  prompt: string,
  schema: T,
  signal?: AbortSignal,
  attempts = 2
): Promise<z.infer<T>> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    signal?.throwIfAborted();
    try {
      const response = await model.invoke(prompt, { signal });
      const parsed = extractJson(messageText(response.content));
      const result = schema.safeParse(parsed);
      if (result.success) return result.data;
      lastError = new Error(`Schema validation failed: ${result.error.message}`);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

export async function generateText(model: BaseChatModel, prompt: string, signal?: AbortSignal): Promise<string> {
  const response = await model.invoke(prompt, { signal });
  return messageText(response.content).trim();
}
