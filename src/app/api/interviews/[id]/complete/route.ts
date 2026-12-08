import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { interviews, reports, transcripts } from "@/lib/db/schema";
import { getServerSession } from "@/lib/auth/session";
import { generateInterviewEvaluation } from "@/lib/evaluation/evaluator";

const completeSchema = z.object({
  durationSeconds: z.number().int().min(0).max(14400).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const body = await req.json().catch(() => ({}));
    const parsed = completeSchema.parse(body);

    const [interview] = await db
      .select()
      .from(interviews)
      .where(and(eq(interviews.id, id), eq(interviews.userId, session.user.id)))
      .limit(1);

    if (!interview) {
      return NextResponse.json(
        { error: "Interview not found" },
        { status: 404 }
      );
    }

    // Return existing report idempotently if already generated
    const [existingReport] = await db
      .select()
      .from(reports)
      .where(eq(reports.interviewId, id))
      .limit(1);

    if (existingReport) {
      return NextResponse.json({ report: existingReport });
    }

    const durationSeconds =
      typeof parsed.durationSeconds === "number"
        ? parsed.durationSeconds
        : interview.durationSeconds;

    await db
      .update(interviews)
      .set({
        status: "completed",
        endedAt: interview.endedAt ?? new Date(),
        durationSeconds,
        updatedAt: new Date(),
      })
      .where(eq(interviews.id, id));

    const turns = await db
      .select()
      .from(transcripts)
      .where(eq(transcripts.interviewId, id))
      .orderBy(asc(transcripts.turnIndex));

    const { report: evalPayload, model } = await generateInterviewEvaluation({
      mode: interview.mode,
      answerDepth: interview.answerDepth,
      targetRole: interview.targetRole,
      durationSeconds,
      turns: turns.map((t) => ({
        speaker: t.speaker,
        content: t.content,
        wasInterrupted: t.wasInterrupted,
      })),
    });

    const [savedReport] = await db
      .insert(reports)
      .values({
        interviewId: id,
        userId: session.user.id,
        overallScore: evalPayload.overallScore,
        rubricScores: evalPayload.rubricScores,
        summary: evalPayload.summary,
        strengths: evalPayload.strengths,
        improvements: evalPayload.improvements,
        recommendedNextStep: evalPayload.recommendedNextStep,
        evaluatorModel: model,
      })
      .returning();

    return NextResponse.json({ report: savedReport }, { status: 201 });
  } catch (err) {
    console.error("Failed to complete interview:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate evaluation report",
      },
      { status: 500 }
    );
  }
}
