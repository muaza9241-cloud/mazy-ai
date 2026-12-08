import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { interviews, reports, transcripts } from "@/lib/db/schema";
import { getServerSession } from "@/lib/auth/session";

const patchInterviewSchema = z.object({
  status: z.enum(["created", "active", "completed", "abandoned"]).optional(),
  durationSeconds: z.number().int().min(0).max(14400).optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  const [interview] = await db
    .select()
    .from(interviews)
    .where(and(eq(interviews.id, id), eq(interviews.userId, session.user.id)))
    .limit(1);

  if (!interview) {
    return NextResponse.json({ error: "Interview not found" }, { status: 404 });
  }

  const turns = await db
    .select()
    .from(transcripts)
    .where(eq(transcripts.interviewId, id))
    .orderBy(asc(transcripts.turnIndex));

  const [report] = await db
    .select()
    .from(reports)
    .where(eq(reports.interviewId, id))
    .limit(1);

  return NextResponse.json({
    interview,
    transcripts: turns,
    report: report ?? null,
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const body = await req.json();
    const parsed = patchInterviewSchema.parse(body);

    const [existing] = await db
      .select()
      .from(interviews)
      .where(and(eq(interviews.id, id), eq(interviews.userId, session.user.id)))
      .limit(1);

    if (!existing) {
      return NextResponse.json(
        { error: "Interview not found" },
        { status: 404 }
      );
    }

    const updateValues: Partial<typeof interviews.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (parsed.status) {
      updateValues.status = parsed.status;
      if (parsed.status === "active" && !existing.startedAt) {
        updateValues.startedAt = new Date();
      }
      if (
        (parsed.status === "completed" || parsed.status === "abandoned") &&
        !existing.endedAt
      ) {
        updateValues.endedAt = new Date();
      }
    }

    if (typeof parsed.durationSeconds === "number") {
      updateValues.durationSeconds = parsed.durationSeconds;
    }

    const [updated] = await db
      .update(interviews)
      .set(updateValues)
      .where(and(eq(interviews.id, id), eq(interviews.userId, session.user.id)))
      .returning();

    return NextResponse.json({ interview: updated });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid update payload", details: err.flatten() },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Failed to update interview" },
      { status: 500 }
    );
  }
}
