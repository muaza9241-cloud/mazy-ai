# Mazy — AI Voice Interview Coach (Phase 1 MVP)

Original AI voice interview practice studio built for university students preparing for technical and internship interviews.

## Stack
- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4
- **Auth:** Better Auth (email/password)
- **Database:** Neon PostgreSQL + Drizzle ORM
- **Voice Provider (Default):** Groq Whisper (`whisper-large-v3-turbo`) + Groq Llama 3.1 (`llama-3.1-8b-instant`, with fallback to `openai/gpt-oss-20b` / `qwen/qwen3-32b`) + Browser Web Speech TTS & VAD barge-in interruption
- **Swappable Provider:** Gemini Live API adapter stubbed (`VOICE_PROVIDER=gemini_live`)

## Local Setup

1. Install dependencies:
   ```bash
   yarn install
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env.local
   ```
   Fill in `DATABASE_URL`, `BETTER_AUTH_SECRET`, and `GROQ_API_KEY`.
3. Push the Drizzle schema to Neon PostgreSQL:
   ```bash
   yarn db:push
   ```
4. Start the development server:
   ```bash
   yarn dev
   ```
