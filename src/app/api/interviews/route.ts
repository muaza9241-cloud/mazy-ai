import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { interviews, reports } from "@/lib/db/schema";
import { getServerSession } from "@/lib/auth/session";
import type { VoiceProviderId } from "@/lib/voice/types";

const createInterviewSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  targetRole: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .default("Software Engineering Intern"),
  mode: z.enum(["prep", "mock", "tough"]).default("mock"),
  answerDepth: z.enum(["short", "standard", "deep"]).default("standard"),
});

function resolveActiveProvider(): VoiceProviderId {
  return process.env.VOICE_PROVIDER === "gemini_live"
    ? "gemini_live"
    : "groq_pipeline";
}

export async function GET() {
  const session = await getServerSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await db
    .select({
      id: interviews.id,
      title: interviews.title,
      targetRole: interviews.targetRole,
      mode: interviews.mode,
      answerDepth: interviews.answerDepth,
      provider: interviews.provider,
      status: interviews.status,
      durationSeconds: interviews.durationSeconds,
      createdAt: interviews.createdAt,
      reportId: reports.id,
      overallScore: reports.overallScore,
    })
    .from(interviews)
    .leftJoin(reports, eq(reports.interviewId, interviews.id))
    .where(eq(interviews.userId, session.user.id))
    .orderBy(desc(interviews.createdAt))
    .limit(25);

  return NextResponse.json({ interviews: rows });
}

export async function POST(req: Request) {
  const session = await getServerSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = createInterviewSchema.parse(body);

    const modeLabel =
      parsed.mode.charAt(0).toUpperCase() + parsed.mode.slice(1);
    const title =
      parsed.title || `${modeLabel} Interview — ${parsed.targetRole}`;

    const [created] = await db
      .insert(interviews)
      .values({
        userId: session.user.id,
        title,
        targetRole: parsed.targetRole,
        mode: parsed.mode,
        answerDepth: parsed.answerDepth,
        provider: resolveActiveProvider(),
        status: "created",
      })
      .returning();

    return NextResponse.json({ interview: created }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid interview configuration", details: err.flatten() },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Failed to create interview session" },
      { status: 500 }
    );
  }
}
