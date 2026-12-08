"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Clock,
  FileBarChart2,
  Loader2,
  Mic,
  Play,
  Sparkles,
} from "lucide-react";
import { MicTester } from "@/components/interview/MicTester";
import { ModeDepthSelector } from "@/components/interview/ModeDepthSelector";
import type { AnswerDepth, InterviewMode } from "@/lib/voice/types";

export interface DashboardInterviewItem {
  id: string;
  title: string;
  targetRole: string;
  mode: InterviewMode;
  answerDepth: AnswerDepth;
  provider: "groq_pipeline" | "gemini_live";
  status: "created" | "active" | "completed" | "abandoned";
  durationSeconds: number;
  createdAt: string;
  reportId: string | null;
  overallScore: number | null;
}

interface DashboardClientProps {
  userName: string;
  activeProvider: "groq_pipeline" | "gemini_live";
  initialInterviews: DashboardInterviewItem[];
}

const ROLE_PRESETS = [
  "Software Engineering Intern",
  "Frontend Engineering Intern",
  "Backend / Systems Intern",
  "Data & ML Intern",
];

export function DashboardClient({
  userName,
  activeProvider,
  initialInterviews,
}: DashboardClientProps) {
  const router = useRouter();
  const [targetRole, setTargetRole] = useState("Software Engineering Intern");
  const [mode, setMode] = useState<InterviewMode>("mock");
  const [answerDepth, setAnswerDepth] = useState<AnswerDepth>("standard");
  const [micDeviceId, setMicDeviceId] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleStartSession(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);

    try {
      const res = await fetch("/api/interviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetRole: targetRole.trim() || "Software Engineering Intern",
          mode,
          answerDepth,
        }),
      });

      const payload = (await res.json()) as {
        interview?: { id: string };
        error?: string;
      };

      if (!res.ok || !payload.interview) {
        throw new Error(payload.error || "Could not create session.");
      }

      router.push(`/interview/${payload.interview.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to start interview."
      );
      setCreating(false);
    }
  }

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            Mazy Practice Studio
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Ready to practice, {userName.split(" ")[0]}?
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Configure your interview mode, answer depth, and test your mic
            before entering the voice room.
          </p>
        </div>

        <span className="rounded-full border border-slate-800 bg-slate-900 px-3.5 py-1.5 font-mono text-xs text-slate-300">
          Active Voice Engine:{" "}
          <strong className="text-indigo-300">
            {activeProvider === "gemini_live"
              ? "Gemini Live"
              : "Groq Whisper + Llama 3.1 8B"}
          </strong>
        </span>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* New Interview Builder */}
        <form
          onSubmit={handleStartSession}
          className="space-y-6 rounded-3xl border border-slate-800 bg-slate-900/75 p-6 sm:p-8 lg:col-span-8"
        >
          <div>
            <label
              htmlFor="targetRole"
              className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Target Role / Track
            </label>
            <input
              id="targetRole"
              type="text"
              required
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g. Software Engineering Intern"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <div className="mt-2.5 flex flex-wrap gap-2">
              {ROLE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTargetRole(preset)}
                  className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                    targetRole === preset
                      ? "border-indigo-400/50 bg-indigo-500/15 text-indigo-200"
                      : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <ModeDepthSelector
            mode={mode}
            answerDepth={answerDepth}
            onModeChange={setMode}
            onDepthChange={setAnswerDepth}
          />

          <MicTester
            selectedDeviceId={micDeviceId}
            onDeviceChange={setMicDeviceId}
          />

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end pt-2">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 rounded-2xl bg-indigo-500 px-6 py-3.5 text-sm font-semibold text-white shadow-xl shadow-indigo-500/25 transition hover:bg-indigo-400 disabled:opacity-60"
            >
              {creating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating Session...
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" />
                  Enter Voice Room with Mazy
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>

        {/* Past Sessions & Reports */}
        <div className="rounded-3xl border border-slate-800 bg-slate-900/75 p-6 lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-white">
              Recent Interviews
            </h2>
            <span className="font-mono text-xs text-slate-400">
              {initialInterviews.length} saved
            </span>
          </div>

          {initialInterviews.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 p-6 text-center text-xs leading-relaxed text-slate-400">
              Your completed sessions, transcripts, and evaluation scorecards
              will appear here.
            </div>
          ) : (
            <div className="space-y-3">
              {initialInterviews.map((item) => {
                const isCompleted = item.status === "completed" && item.reportId;
                const href = isCompleted
                  ? `/reports/${item.id}`
                  : `/interview/${item.id}`;
                return (
                  <Link
                    key={item.id}
                    href={href}
                    className="block rounded-2xl border border-slate-800 bg-slate-950/75 p-4 transition hover:border-indigo-500/50 hover:bg-slate-900"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="line-clamp-1 text-sm font-semibold text-white">
                        {item.targetRole}
                      </p>
                      {typeof item.overallScore === "number" ? (
                        <span className="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-300">
                          {item.overallScore}/100
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                          {item.status}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span className="uppercase text-indigo-300">
                        {item.mode}
                      </span>
                      <span>•</span>
                      <span className="uppercase">{item.answerDepth}</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {Math.floor(item.durationSeconds / 60)}m{" "}
                        {item.durationSeconds % 60}s
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
                      {isCompleted ? (
                        <>
                          <FileBarChart2 className="h-3.5 w-3.5" />
                          View Evaluation Report
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          Resume Session
                        </>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
