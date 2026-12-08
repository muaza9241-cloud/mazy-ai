import { notFound, redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { interviews, transcripts } from "@/lib/db/schema";
import { requireServerUser } from "@/lib/auth/session";
import { InterviewRoom } from "@/components/interview/InterviewRoom";
import type { VoiceTranscriptTurn } from "@/lib/voice/types";

export const dynamic = "force-dynamic";

export default async function InterviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireServerUser();
  const { id } = await params;

  const [interview] = await db
    .select()
    .from(interviews)
    .where(and(eq(interviews.id, id), eq(interviews.userId, user.id)))
    .limit(1);

  if (!interview) {
    notFound();
  }

  if (interview.status === "completed") {
    redirect(`/reports/${interview.id}`);
  }

  const savedTurns = await db
    .select()
    .from(transcripts)
    .where(eq(transcripts.interviewId, id))
    .orderBy(asc(transcripts.turnIndex));

  const initialTurns: VoiceTranscriptTurn[] = savedTurns
    .filter((t) => t.speaker === "user" || t.speaker === "mazy")
    .map((t) => ({
      turnIndex: t.turnIndex,
      speaker: t.speaker === "mazy" ? "mazy" : "user",
      content: t.content,
      wasInterrupted: t.wasInterrupted,
      startOffsetMs: t.startOffsetMs ?? undefined,
      endOffsetMs: t.endOffsetMs ?? undefined,
    }));

  return (
    <InterviewRoom
      interviewId={interview.id}
      title={interview.title}
      targetRole={interview.targetRole}
      mode={interview.mode}
      answerDepth={interview.answerDepth}
      provider={interview.provider}
      initialTurns={initialTurns}
    />
  );
}
