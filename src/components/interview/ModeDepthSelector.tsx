"use client";

import { Flame, GraduationCap, Briefcase } from "lucide-react";
import {
  DEPTH_META,
  MODE_META,
  type AnswerDepth,
  type InterviewMode,
} from "@/lib/voice/types";

interface ModeDepthSelectorProps {
  mode: InterviewMode;
  answerDepth: AnswerDepth;
  onModeChange: (mode: InterviewMode) => void;
  onDepthChange: (depth: AnswerDepth) => void;
}

const MODE_ICONS: Record<InterviewMode, typeof GraduationCap> = {
  prep: GraduationCap,
  mock: Briefcase,
  tough: Flame,
};

export function ModeDepthSelector({
  mode,
  answerDepth,
  onModeChange,
  onDepthChange,
}: ModeDepthSelectorProps) {
  const modes: InterviewMode[] = ["prep", "mock", "tough"];
  const depths: AnswerDepth[] = ["short", "standard", "deep"];

  return (
    <div className="space-y-6">
      <div>
        <label className="mb-2.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
          Interview Mode
        </label>
        <div className="grid gap-3 sm:grid-cols-3">
          {modes.map((m) => {
            const meta = MODE_META[m];
            const Icon = MODE_ICONS[m];
            const active = mode === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => onModeChange(m)}
                className={`flex flex-col rounded-2xl border p-4 text-left transition ${
                  active
                    ? "border-indigo-400 bg-indigo-500/15 shadow-lg shadow-indigo-500/10"
                    : "border-slate-800 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-900/70"
                }`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <Icon
                    className={`h-5 w-5 ${
                      active ? "text-indigo-300" : "text-slate-400"
                    }`}
                  />
                  {active && (
                    <span className="rounded-full bg-indigo-500 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                      Selected
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-white">{meta.label}</p>
                <p className="mt-0.5 text-xs font-medium text-indigo-300">
                  {meta.tagline}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  {meta.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="mb-2.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
          Mazy Answer Depth
        </label>
        <div className="grid gap-3 sm:grid-cols-3">
          {depths.map((d) => {
            const meta = DEPTH_META[d];
            const active = answerDepth === d;
            return (
              <button
                key={d}
                type="button"
                onClick={() => onDepthChange(d)}
                className={`rounded-2xl border px-4 py-3 text-left transition ${
                  active
                    ? "border-emerald-400/80 bg-emerald-500/10"
                    : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white">
                    {meta.label}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {meta.targetSentences.split(" ")[0]}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">{meta.summary}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
