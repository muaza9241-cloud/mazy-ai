import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { interviews, reports, transcripts } from "@/lib/db/schema";
import { requireServerUser } from "@/lib/auth/session";
import { EvaluationReport } from "@/components/report/EvaluationReport";

export const dynamic = "force-dynamic";

export default async function ReportPage({
  params,
}: {
  params: Promise<{ interviewId: string }>;
}) {
  const user = await requireServerUser();
  const { interviewId } = await params;

  const [interview] = await db
    .select()
    .from(interviews)
    .where(
      and(eq(interviews.id, interviewId), eq(interviews.userId, user.id))
    )
    .limit(1);

  if (!interview) {
    notFound();
  }

  const [report] = await db
    .select()
    .from(reports)
    .where(eq(reports.interviewId, interviewId))
    .limit(1);

  if (!report) {
    notFound();
  }

  const savedTurns = await db
    .select()
    .from(transcripts)
    .where(eq(transcripts.interviewId, interviewId))
    .orderBy(asc(transcripts.turnIndex));

  return (
    <EvaluationReport
      interview={interview}
      report={report}
      transcripts={savedTurns}
    />
  );
}
