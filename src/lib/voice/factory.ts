import type { VoiceProviderId, VoiceSessionAdapter } from "./types";
import { GroqPipelineVoiceAdapter } from "./providers/groq-pipeline";
import { GeminiLiveVoiceAdapter } from "./providers/gemini-live";

export function getActiveVoiceProvider(): VoiceProviderId {
  if (
    typeof process !== "undefined" &&
    process.env.NEXT_PUBLIC_VOICE_PROVIDER === "gemini_live"
  ) {
    return "gemini_live";
  }
  return "groq_pipeline";
}

export function createVoiceAdapter(
  providerId: VoiceProviderId = getActiveVoiceProvider()
): VoiceSessionAdapter {
  switch (providerId) {
    case "gemini_live":
      return new GeminiLiveVoiceAdapter();
    case "groq_pipeline":
    default:
      return new GroqPipelineVoiceAdapter();
  }
}
