"use client";

import { useEffect, useRef } from "react";
import { MessageSquareText, Slash } from "lucide-react";
import type { VoiceTranscriptTurn } from "@/lib/voice/types";

interface TranscriptDrawerProps {
  turns: VoiceTranscriptTurn[];
  partialUser: string;
  partialMazy: string;
}

export function TranscriptDrawer({
  turns,
  partialUser,
  partialMazy,
}: TranscriptDrawerProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns.length, partialUser, partialMazy]);

  return (
    <aside className="flex h-full flex-col rounded-3xl border border-slate-800 bg-slate-900/70">
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <div className="flex items-center gap-2">
          <MessageSquareText className="h-4 w-4 text-indigo-400" />
          <h2 className="text-sm font-bold text-white">Live Transcript</h2>
        </div>
        <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-mono text-[11px] text-slate-300">
          {turns.length} turns
        </span>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {turns.length === 0 && !partialMazy && !partialUser && (
          <div className="flex h-48 items-center justify-center rounded-2xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
            Start the voice session and Mazy will greet you and ask your
            opening question.
          </div>
        )}

        {turns.map((turn) => {
          const isMazy = turn.speaker === "mazy";
          return (
            <div
              key={`${turn.turnIndex}-${turn.speaker}`}
              className={`rounded-2xl border p-3.5 text-sm leading-relaxed ${
                isMazy
                  ? "border-indigo-500/25 bg-indigo-500/10 text-slate-100"
                  : "ml-4 border-slate-700/80 bg-slate-950/75 text-slate-200"
              }`}
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${
                    isMazy ? "text-indigo-300" : "text-emerald-300"
                  }`}
                >
                  {isMazy ? "Mazy (AI Interviewer)" : "You"}
                </span>
                {turn.wasInterrupted && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                    <Slash className="h-2.5 w-2.5" />
                    Interrupted
                  </span>
                )}
              </div>
              <p className="whitespace-pre-wrap text-[13px]">{turn.content}</p>
            </div>
          );
        })}

        {partialUser && (
          <div className="ml-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs italic text-emerald-200">
            You: {partialUser}
          </div>
        )}

        {partialMazy && (
          <div className="rounded-2xl border border-indigo-400/30 bg-indigo-500/10 p-3.5 text-[13px] text-indigo-100">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-indigo-300">
              Mazy (speaking...)
            </span>
            {partialMazy}
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </aside>
  );
}
