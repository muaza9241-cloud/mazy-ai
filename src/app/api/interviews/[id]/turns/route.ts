import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { interviews, transcripts } from "@/lib/db/schema";
import { getServerSession } from "@/lib/auth/session";

const turnSchema = z.object({
  turnIndex: z.number().int().min(0),
  speaker: z.enum(["user", "mazy", "system"]),
  content: z.string().trim().min(1).max(12000),
  wasInterrupted: z.boolean().default(false),
  startOffsetMs: z.number().int().min(0).optional(),
  endOffsetMs: z.number().int().min(0).optional(),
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

  const [interview] = await db
    .select({ id: interviews.id })
    .from(interviews)
    .where(and(eq(interviews.id, id), eq(interviews.userId, session.user.id)))
    .limit(1);

  if (!interview) {
    return NextResponse.json({ error: "Interview not found" }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = turnSchema.parse(body);

    const [saved] = await db
      .insert(transcripts)
      .values({
        interviewId: id,
        turnIndex: parsed.turnIndex,
        speaker: parsed.speaker,
        content: parsed.content,
        wasInterrupted: parsed.wasInterrupted,
        startOffsetMs: parsed.startOffsetMs ?? null,
        endOffsetMs: parsed.endOffsetMs ?? null,
      })
      .onConflictDoUpdate({
        target: [transcripts.interviewId, transcripts.turnIndex],
        set: {
          content: parsed.content,
          wasInterrupted: parsed.wasInterrupted,
          endOffsetMs: parsed.endOffsetMs ?? null,
        },
      })
      .returning();

    return NextResponse.json({ turn: saved }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid transcript turn", details: err.flatten() },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Failed to save transcript turn" },
      { status: 500 }
    );
  }
}
