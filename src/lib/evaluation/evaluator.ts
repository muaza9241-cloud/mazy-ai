import Groq from "groq-sdk";
import { createGroqChatWithFallback } from "@/lib/voice/groq-models";
import type { AnswerDepth, InterviewMode } from "@/lib/voice/types";
import {
  evaluationReportSchema,
  type EvaluationReportPayload,
} from "./schema";

interface TranscriptInput {
  speaker: "user" | "mazy" | "system";
  content: string;
  wasInterrupted: boolean;
}

export async function generateInterviewEvaluation(params: {
  mode: InterviewMode;
  answerDepth: AnswerDepth;
  targetRole: string;
  durationSeconds: number;
  turns: TranscriptInput[];
}): Promise<{ report: EvaluationReportPayload; model: string }> {
  const userTurns = params.turns.filter((t) => t.speaker === "user");

  // Graceful deterministic fallback if the session had no user utterances
  if (userTurns.length === 0) {
    return {
      model: "rule-fallback-no-speech",
      report: {
        overallScore: 0,
        rubricScores: {
          technicalAccuracy: 0,
          communication: 0,
          structure: 0,
          depth: 0,
          clarity: 0,
        },
        summary:
          "The session ended before any spoken or typed candidate responses were recorded. Run your microphone test and speak at least a couple of turns to receive a full rubric evaluation.",
        strengths: [
          "Completed session setup and initialized the interview environment.",
          "Selected a structured practice mode and answer depth target.",
        ],
        improvements: [
          "Verify microphone input levels before starting the live session.",
          "Answer at least 2 to 3 prompts so Mazy can evaluate technical accuracy and structure.",
        ],
        recommendedNextStep:
          "Launch a new Prep Mode session, check the live mic meter, and walk through one project or data-structure question.",
      },
    };
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is missing; cannot generate evaluation report.");
  }

  const groq = new Groq({ apiKey });

  const formattedTranscript = params.turns
    .map(
      (t, idx) =>
        `[${idx + 1}] ${t.speaker.toUpperCase()}${t.wasInterrupted ? " (interrupted)" : ""}: ${t.content}`
    )
    .join("\n");

  const { completion, model } = await createGroqChatWithFallback(groq, {
    temperature: 0.25,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You are an expert engineering hiring committee evaluator reviewing a university student's voice practice interview with Mazy (AI Interviewer).
Evaluate strictly based on the transcript evidence. Do not invent achievements the student did not state.
Return ONLY valid JSON matching this exact structure:
{
  "overallScore": integer 0-100,
  "rubricScores": {
    "technicalAccuracy": integer 0-100,
    "communication": integer 0-100,
    "structure": integer 0-100,
    "depth": integer 0-100,
    "clarity": integer 0-100
  },
  "summary": "2-4 sentence grounded summary of performance",
  "strengths": ["2 to 4 concrete strengths citing what the candidate actually did"],
  "improvements": ["2 to 4 specific, actionable improvements"],
  "recommendedNextStep": "1 concrete practice drill for the student's next session"
}`,
      },
      {
        role: "user",
        content: `Session Context:
- Target Role: ${params.targetRole}
- Mode: ${params.mode}
- Answer Depth Target: ${params.answerDepth}
- Duration: ${params.durationSeconds} seconds
- Candidate Turns: ${userTurns.length}

Transcript:
${formattedTranscript}`,
      },
    ],
  });

  const rawContent = completion.choices[0]?.message?.content;
  if (!rawContent) {
    throw new Error("Empty evaluation response from Groq evaluator.");
  }

  const parsed = evaluationReportSchema.parse(JSON.parse(rawContent));
  return {
    report: parsed,
    model,
  };
}
