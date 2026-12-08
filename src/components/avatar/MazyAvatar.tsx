"use client";

import Image from "next/image";
import { ShieldCheck } from "lucide-react";
import type { VoiceSessionState } from "@/lib/voice/types";

interface MazyAvatarProps {
  state: VoiceSessionState;
  speakingLevel: number; // 0..1
  caption?: string;
}

const STATE_LABELS: Record<
  VoiceSessionState,
  { label: string; dotClass: string; badgeClass: string }
> = {
  idle: {
    label: "Ready",
    dotClass: "bg-slate-400",
    badgeClass: "border-slate-700 bg-slate-900/80 text-slate-300",
  },
  connecting: {
    label: "Connecting...",
    dotClass: "bg-amber-400 animate-pulse",
    badgeClass: "border-amber-500/30 bg-amber-500/10 text-amber-200",
  },
  listening: {
    label: "Listening",
    dotClass: "bg-emerald-400 animate-pulse",
    badgeClass: "border-emerald-500/30 bg-emerald-500/10 text-emerald-200",
  },
  thinking: {
    label: "Thinking...",
    dotClass: "bg-violet-400 animate-ping",
    badgeClass: "border-violet-500/30 bg-violet-500/10 text-violet-200",
  },
  speaking: {
    label: "Speaking",
    dotClass: "bg-indigo-400 animate-pulse",
    badgeClass: "border-indigo-400/40 bg-indigo-500/20 text-indigo-100",
  },
  error: {
    label: "Attention needed",
    dotClass: "bg-rose-400",
    badgeClass: "border-rose-500/40 bg-rose-500/10 text-rose-200",
  },
  ended: {
    label: "Session ended",
    dotClass: "bg-slate-500",
    badgeClass: "border-slate-700 bg-slate-900 text-slate-400",
  },
};

const WAVE_WEIGHTS = [0.45, 0.72, 0.95, 1.0, 0.92, 0.68, 0.42];

export function MazyAvatar({ state, speakingLevel, caption }: MazyAvatarProps) {
  const clamped = Math.max(0, Math.min(1, speakingLevel));
  const isSpeaking = state === "speaking" && clamped > 0.03;
  const statusInfo = STATE_LABELS[state];

  const ringScale = 1 + clamped * 0.06;
  const mouthHeightPx = isSpeaking ? 2 + clamped * 7 : 0;
  const mouthOpacity = isSpeaking ? 0.42 + clamped * 0.35 : 0;

  return (
    <div className="relative flex flex-col items-center">
      {/* Audio-reactive ambient halo */}
      <div className="relative flex items-center justify-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-4 rounded-[34px] bg-indigo-500/20 blur-2xl transition-all duration-100"
          style={{
            opacity: isSpeaking ? 0.35 + clamped * 0.55 : 0.14,
            transform: `scale(${ringScale})`,
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1.5 rounded-[30px] border border-indigo-400/30 transition-transform duration-75"
          style={{
            opacity: isSpeaking ? 0.4 + clamped * 0.6 : 0.12,
            transform: `scale(${1 + clamped * 0.025})`,
          }}
        />

        {/* Video call stage frame */}
        <div className="relative h-[300px] w-[300px] overflow-hidden rounded-[26px] border border-slate-700/80 bg-slate-900 shadow-2xl sm:h-[340px] sm:w-[340px]">
          <Image
            src="/images/mazy-avatar.jpg"
            alt="Mazy — AI Interviewer"
            fill
            priority
            sizes="340px"
            className="object-cover transition-transform duration-100"
            style={{
              transform: `scale(${1 + clamped * 0.014})`,
            }}
          />

          {/* Audio-synced subtle lip/jaw motion overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-[60.8%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#361d1c] transition-all duration-75"
            style={{
              width: `${20 + clamped * 5}px`,
              height: `${mouthHeightPx}px`,
              opacity: mouthOpacity,
              boxShadow: isSpeaking
                ? "0 1px 4px rgba(15, 23, 42, 0.55)"
                : "none",
            }}
          />

          {/* Top overlay badges */}
          <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md ${statusInfo.badgeClass}`}
            >
              <span className={`h-2 w-2 rounded-full ${statusInfo.dotClass}`} />
              {statusInfo.label}
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/35 bg-slate-950/75 px-2.5 py-1 text-[11px] font-semibold text-indigo-200 backdrop-blur-md">
              <ShieldCheck className="h-3.5 w-3.5 text-indigo-300" />
              AI Interviewer
            </div>
          </div>

          {/* Bottom name + live speaking wave overlay */}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/95 via-slate-950/70 to-transparent px-4 pb-3.5 pt-10">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-white">Mazy</p>
                <p className="text-[11px] text-slate-300">
                  Technical &amp; Internship Coach
                </p>
              </div>

              {/* 7-bar audio-synced waveform */}
              <div
                aria-label="Mazy audio waveform"
                className="flex h-7 items-center gap-1 rounded-full border border-slate-700/70 bg-slate-900/80 px-2.5 backdrop-blur"
              >
                {WAVE_WEIGHTS.map((weight, idx) => {
                  const barHeight = isSpeaking
                    ? Math.max(4, Math.round(4 + clamped * weight * 16))
                    : state === "listening"
                      ? 5
                      : 4;
                  return (
                    <span
                      key={idx}
                      className={`w-1 rounded-full transition-all duration-75 ${
                        isSpeaking
                          ? "bg-indigo-400"
                          : state === "listening"
                            ? "bg-emerald-400/60"
                            : "bg-slate-600"
                      }`}
                      style={{ height: `${barHeight}px` }}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Live caption strip */}
      {caption && (
        <div className="mt-4 max-w-xl rounded-2xl border border-slate-800 bg-slate-900/80 px-4 py-3 text-center text-sm leading-relaxed text-slate-200 shadow-lg">
          {caption}
        </div>
      )}
    </div>
  );
}
