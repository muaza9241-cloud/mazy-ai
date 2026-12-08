import Groq from "groq-sdk";

export const GROQ_STT_MODEL = "whisper-large-v3-turbo";

export const GROQ_LLM_MODELS = [
  "llama-3.1-8b-instant",
  "openai/gpt-oss-20b",
  "qwen/qwen3-32b",
] as const;

export type GroqChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

/**
 * Returns true if the Groq SDK error indicates a missing/deprecated model (404 / model_not_found).
 */
export function isGroqModelNotFoundError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const candidate = err as {
    status?: number;
    code?: string;
    message?: string;
    error?: { code?: string; type?: string; message?: string };
  };

  if (candidate.status === 404) return true;
  const code = candidate.code || candidate.error?.code;
  if (code === "model_not_found") return true;

  const msg = (candidate.message || candidate.error?.message || "").toLowerCase();
  return msg.includes("model_not_found") || msg.includes("does not exist");
}

export async function streamGroqChatWithFallback(
  groq: Groq,
  params: {
    messages: GroqChatMessage[];
    temperature?: number;
    max_tokens?: number;
  }
) {
  let lastError: unknown;

  for (const model of GROQ_LLM_MODELS) {
    try {
      const stream = await groq.chat.completions.create({
        model,
        messages: params.messages,
        temperature: params.temperature ?? 0.65,
        max_tokens: params.max_tokens ?? 220,
        stream: true,
      });
      return { stream, model };
    } catch (err) {
      lastError = err;
      if (!isGroqModelNotFoundError(err)) {
        throw err;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("All configured Groq LLM models returned 404 model_not_found.");
}

export async function createGroqChatWithFallback(
  groq: Groq,
  params: {
    messages: GroqChatMessage[];
    temperature?: number;
    response_format?: { type: "json_object" };
  }
) {
  let lastError: unknown;

  for (const model of GROQ_LLM_MODELS) {
    try {
      const completion = await groq.chat.completions.create({
        model,
        messages: params.messages,
        temperature: params.temperature ?? 0.25,
        response_format: params.response_format,
      });
      return { completion, model };
    } catch (err) {
      lastError = err;
      if (!isGroqModelNotFoundError(err)) {
        throw err;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("All configured Groq LLM models returned 404 model_not_found.");
}
