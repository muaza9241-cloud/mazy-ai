import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";

/**
 * Ephemeral token stub for the swappable Gemini Live API adapter.
 * Phase 1 defaults to "groq_pipeline"; enable Gemini Live by setting
 * VOICE_PROVIDER=gemini_live and GEMINI_API_KEY in .env.local.
 */
export async function POST() {
  const session = await getServerSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY);

  return NextResponse.json(
    {
      provider: "gemini_live",
      configured: hasGeminiKey,
      status: "stubbed",
      message: hasGeminiKey
        ? "Gemini Live adapter is stubbed in Phase 1. Switch VOICE_PROVIDER=groq_pipeline for active free-tier voice sessions or implement @google/genai ephemeral token minting here."
        : "GEMINI_API_KEY is not set. Phase 1 uses Groq Whisper + Llama 3.1 8B + Web Speech TTS by default.",
    },
    { status: 501 }
  );
}
