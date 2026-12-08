import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { interviews, reports } from "@/lib/db/schema";
import { requireServerUser } from "@/lib/auth/session";
import {
  DashboardClient,
  type DashboardInterviewItem,
} from "@/components/dashboard/DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireServerUser();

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
    .where(eq(interviews.userId, user.id))
    .orderBy(desc(interviews.createdAt))
    .limit(20);

  const serialized: DashboardInterviewItem[] = rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
  }));

  const activeProvider =
    process.env.VOICE_PROVIDER === "gemini_live"
      ? "gemini_live"
      : "groq_pipeline";

  return (
    <DashboardClient
      userName={user.name}
      activeProvider={activeProvider}
      initialInterviews={serialized}
    />
  );
}
