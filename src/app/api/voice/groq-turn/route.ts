import { NextResponse } from "next/server";
import Groq, { toFile } from "groq-sdk";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { interviews } from "@/lib/db/schema";
import { getServerSession } from "@/lib/auth/session";
import {
  GROQ_STT_MODEL,
  streamGroqChatWithFallback,
} from "@/lib/voice/groq-models";
import { buildMazySystemPrompt } from "@/lib/voice/prompts";
import type { AnswerDepth, InterviewMode } from "@/lib/voice/types";

interface HistoryMessage {
  speaker: "user" | "mazy";
  content: string;
}

function encodeNdjsonLine(payload: Record<string, unknown>): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(payload) + "\n");
}

export async function POST(req: Request) {
  const session = await getServerSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "GROQ_API_KEY is not configured. Add it to .env.local to use Mazy's Groq voice pipeline.",
      },
      { status: 500 }
    );
  }

  const contentType = req.headers.get("content-type") || "";
  let interviewId = "";
  let mode: InterviewMode = "mock";
  let answerDepth: AnswerDepth = "standard";
  let targetRole = "Software Engineering Intern";
  let history: HistoryMessage[] = [];
  let action: "audio" | "greet" | "text" = "audio";
  let textInput = "";
  let audioFile: File | null = null;

  try {
    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      interviewId = String(form.get("interviewId") || "");
      mode = (String(form.get("mode") || "mock") as InterviewMode) || "mock";
      answerDepth =
        (String(form.get("answerDepth") || "standard") as AnswerDepth) ||
        "standard";
      targetRole = String(
        form.get("targetRole") || "Software Engineering Intern"
      );
      const rawHistory = String(form.get("history") || "[]");
      history = JSON.parse(rawHistory) as HistoryMessage[];
      const uploaded = form.get("audio");
      if (uploaded instanceof File) {
        audioFile = uploaded;
      }
      action = "audio";
    } else {
      const body = (await req.json()) as {
        interviewId: string;
        mode?: InterviewMode;
        answerDepth?: AnswerDepth;
        targetRole?: string;
        history?: HistoryMessage[];
        action?: "greet" | "text";
        text?: string;
      };
      interviewId = body.interviewId || "";
      mode = body.mode || "mock";
      answerDepth = body.answerDepth || "standard";
      targetRole = body.targetRole || "Software Engineering Intern";
      history = body.history || [];
      action = body.action || "greet";
      textInput = body.text || "";
    }
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!interviewId) {
    return NextResponse.json(
      { error: "interviewId is required" },
      { status: 400 }
    );
  }

  const [ownedInterview] = await db
    .select({ id: interviews.id })
    .from(interviews)
    .where(
      and(
        eq(interviews.id, interviewId),
        eq(interviews.userId, session.user.id)
      )
    )
    .limit(1);

  if (!ownedInterview) {
    return NextResponse.json({ error: "Interview not found" }, { status: 404 });
  }

  const groq = new Groq({ apiKey });
  const systemPrompt = buildMazySystemPrompt({
    mode,
    answerDepth,
    targetRole,
  });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        let userUtterance = textInput.trim();

        if (action === "audio") {
          if (!audioFile || audioFile.size < 100) {
            controller.enqueue(
              encodeNdjsonLine({
                type: "user_transcript",
                text: "",
              })
            );
            controller.enqueue(encodeNdjsonLine({ type: "ai_done", text: "" }));
            controller.close();
            return;
          }

          const audioBuffer = Buffer.from(await audioFile.arrayBuffer());
          const uploadable = await toFile(
            audioBuffer,
            audioFile.name || "speech.wav",
            { type: audioFile.type || "audio/wav" }
          );

          const transcription = await groq.audio.transcriptions.create({
            file: uploadable,
            model: GROQ_STT_MODEL,
            language: "en",
            response_format: "json",
            temperature: 0,
          });

          userUtterance = (transcription.text || "").trim();
          controller.enqueue(
            encodeNdjsonLine({
              type: "user_transcript",
              text: userUtterance,
            })
          );

          if (!userUtterance) {
            controller.enqueue(encodeNdjsonLine({ type: "ai_done", text: "" }));
            controller.close();
            return;
          }
        }

        const recentHistory = history.slice(-14).map((msg) => ({
          role: (msg.speaker === "user" ? "user" : "assistant") as
            | "user"
            | "assistant",
          content: msg.content,
        }));

        const messages: Array<{
          role: "system" | "user" | "assistant";
          content: string;
        }> = [{ role: "system", content: systemPrompt }, ...recentHistory];

        if (action === "greet") {
          messages.push({
            role: "user",
            content:
              "Start the interview session now with your brief greeting and first question.",
          });
        } else {
          messages.push({
            role: "user",
            content: userUtterance,
          });
        }

        const maxTokens =
          answerDepth === "short" ? 120 : answerDepth === "standard" ? 220 : 380;

        const { stream: llmStream } = await streamGroqChatWithFallback(groq, {
          messages,
          temperature: 0.65,
          max_tokens: maxTokens,
        });

        let fullResponse = "";
        for await (const chunk of llmStream) {
          if (req.signal.aborted) {
            break;
          }
          const delta = chunk.choices[0]?.delta?.content || "";
          if (delta) {
            fullResponse += delta;
            controller.enqueue(
              encodeNdjsonLine({ type: "ai_delta", text: delta })
            );
          }
        }

        controller.enqueue(
          encodeNdjsonLine({
            type: "ai_done",
            text: fullResponse.trim(),
          })
        );
        controller.close();
      } catch (err) {
        const status = (err as { status?: number }).status;
        const message =
          status === 401
            ? "Groq API rejected GROQ_API_KEY (401 Invalid API Key). Update GROQ_API_KEY in .env.local and restart the dev server."
            : err instanceof Error
              ? err.message
              : "Voice pipeline error occurred";
        controller.enqueue(
          encodeNdjsonLine({
            type: "error",
            message,
          })
        );
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
