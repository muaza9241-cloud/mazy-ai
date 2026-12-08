import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Lightbulb,
  Sparkles,
  Target,
  TrendingUp,
  Slash,
} from "lucide-react";
import type { Interview, Report, TranscriptTurn } from "@/lib/db/schema";

interface EvaluationReportProps {
  interview: Interview;
  report: Report;
  transcripts: TranscriptTurn[];
}

const RUBRIC_LABELS: Array<{
  key: keyof Report["rubricScores"];
  label: string;
}> = [
  { key: "technicalAccuracy", label: "Technical Accuracy" },
  { key: "communication", label: "Communication" },
  { key: "structure", label: "Answer Structure" },
  { key: "depth", label: "Technical Depth" },
  { key: "clarity", label: "Clarity & Pacing" },
];

function scoreColor(score: number): string {
  if (score >= 80) return "text-emerald-300";
  if (score >= 60) return "text-indigo-300";
  if (score >= 40) return "text-amber-300";
  return "text-rose-300";
}

function barColor(score: number): string {
  if (score >= 80) return "bg-emerald-400";
  if (score >= 60) return "bg-indigo-400";
  if (score >= 40) return "bg-amber-400";
  return "bg-rose-400";
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs.toString().padStart(2, "0")}s`;
}

export function EvaluationReport({
  interview,
  report,
  transcripts,
}: EvaluationReportProps) {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/dashboard"
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300 hover:text-indigo-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Studio
          </Link>
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {interview.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-300">
            <span className="rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-0.5 font-semibold uppercase text-indigo-200">
              {interview.mode} mode
            </span>
            <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 font-semibold uppercase text-emerald-200">
              {interview.answerDepth} depth
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-slate-300">
              <Clock className="h-3 w-3" />
              {formatDuration(interview.durationSeconds)}
            </span>
          </div>
        </div>

        <Link
          href="/dashboard"
          className="rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400"
        >
          Start Another Interview
        </Link>
      </div>

      {/* Top scorecard summary */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col items-center justify-center rounded-3xl border border-slate-800 bg-slate-900/75 p-8 text-center lg:col-span-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Overall Readiness Score
          </span>
          <div
            className={`mt-3 text-6xl font-extrabold tracking-tight ${scoreColor(report.overallScore)}`}
          >
            {report.overallScore}
            <span className="text-2xl text-slate-500">/100</span>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            {report.summary}
          </p>
          <span className="mt-4 rounded-full border border-slate-800 bg-slate-950 px-3 py-1 font-mono text-[11px] text-slate-400">
            Evaluated by {report.evaluatorModel}
          </span>
        </div>

        <div className="rounded-3xl border border-slate-800 bg-slate-900/75 p-6 lg:col-span-8">
          <div className="mb-5 flex items-center gap-2">
            <Target className="h-5 w-5 text-indigo-400" />
            <h2 className="text-lg font-bold text-white">
              Structured Rubric Breakdown
            </h2>
          </div>

          <div className="space-y-4">
            {RUBRIC_LABELS.map(({ key, label }) => {
              const score = report.rubricScores[key] ?? 0;
              return (
                <div key={key}>
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-200">{label}</span>
                    <span
                      className={`font-mono font-bold ${scoreColor(score)}`}
                    >
                      {score}%
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${barColor(score)}`}
                      style={{ width: `${Math.max(2, score)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Strengths & Improvements */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-3xl border border-emerald-500/25 bg-emerald-500/5 p-6">
          <div className="mb-4 flex items-center gap-2 text-emerald-300">
            <CheckCircle2 className="h-5 w-5" />
            <h2 className="text-base font-bold text-white">Key Strengths</h2>
          </div>
          <ul className="space-y-3">
            {report.strengths.map((item, idx) => (
              <li
                key={idx}
                className="flex gap-2.5 text-sm leading-relaxed text-slate-200"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-3xl border border-amber-500/25 bg-amber-500/5 p-6">
          <div className="mb-4 flex items-center gap-2 text-amber-300">
            <TrendingUp className="h-5 w-5" />
            <h2 className="text-base font-bold text-white">
              Targeted Improvements
            </h2>
          </div>
          <ul className="space-y-3">
            {report.improvements.map((item, idx) => (
              <li
                key={idx}
                className="flex gap-2.5 text-sm leading-relaxed text-slate-200"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Recommended Next Step */}
      <div className="rounded-3xl border border-indigo-500/30 bg-indigo-500/10 p-6">
        <div className="flex items-start gap-3">
          <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-indigo-300" />
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-indigo-200">
              Recommended Next Drill
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-100">
              {report.recommendedNextStep}
            </p>
          </div>
        </div>
      </div>

      {/* Saved Transcript */}
      <div className="rounded-3xl border border-slate-800 bg-slate-900/75 p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-400" />
            <h2 className="text-base font-bold text-white">
              Saved Session Transcript
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-400">
            {transcripts.length} turns recorded
          </span>
        </div>

        {transcripts.length === 0 ? (
          <p className="text-sm text-slate-400">
            No spoken or typed turns were saved during this session.
          </p>
        ) : (
          <div className="space-y-3">
            {transcripts.map((turn) => {
              const isMazy = turn.speaker === "mazy";
              return (
                <div
                  key={turn.id}
                  className={`rounded-2xl border p-4 text-sm leading-relaxed ${
                    isMazy
                      ? "border-indigo-500/20 bg-indigo-500/5 text-slate-200"
                      : "border-slate-800 bg-slate-950/70 text-slate-100"
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between">
                    <span
                      className={`text-xs font-bold uppercase tracking-wider ${
                        isMazy ? "text-indigo-300" : "text-emerald-300"
                      }`}
                    >
                      {isMazy ? "Mazy (AI Interviewer)" : "Candidate"}
                    </span>
                    {turn.wasInterrupted && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                        <Slash className="h-2.5 w-2.5" />
                        Interrupted
                      </span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap">{turn.content}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
