import type {
  VoiceAdapterCallbacks,
  VoiceSessionAdapter,
  VoiceSessionStartConfig,
} from "../types";

/**
 * Swappable Gemini Live API adapter stub (Phase 1).
 * Activate by setting VOICE_PROVIDER=gemini_live and GEMINI_API_KEY in .env.local
 * and implementing the WebSocket live session in Phase 2.
 */
export class GeminiLiveVoiceAdapter implements VoiceSessionAdapter {
  readonly providerId = "gemini_live" as const;

  async start(
    _config: VoiceSessionStartConfig,
    callbacks: VoiceAdapterCallbacks
  ): Promise<void> {
    callbacks.onStateChange("connecting");

    const response = await fetch("/api/voice/token", { method: "POST" });
    const payload = (await response.json().catch(() => ({}))) as {
      message?: string;
    };

    const message =
      payload.message ||
      "Gemini Live adapter is stubbed in Phase 1. Switch VOICE_PROVIDER=groq_pipeline in .env.local.";

    callbacks.onStateChange("error");
    callbacks.onError(message);
    throw new Error(message);
  }

  interrupt(): void {
    // No-op in stub
  }

  setMuted(_muted: boolean): void {
    // No-op in stub
  }

  async sendTextMessage(_text: string): Promise<void> {
    throw new Error("Gemini Live adapter is stubbed in Phase 1.");
  }

  async triggerGreeting(): Promise<void> {
    throw new Error("Gemini Live adapter is stubbed in Phase 1.");
  }

  async replayLastAudio(_fallbackText?: string): Promise<void> {
    throw new Error("Gemini Live adapter is stubbed in Phase 1.");
  }

  async stop(): Promise<void> {
    // No-op in stub
  }
}
