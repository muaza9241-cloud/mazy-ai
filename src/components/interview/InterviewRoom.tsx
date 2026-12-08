"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Hand,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  Play,
  RotateCcw,
  Send,
  Volume2,
  X,
} from "lucide-react";
import { MazyAvatar } from "@/components/avatar/MazyAvatar";
import { TranscriptDrawer } from "./TranscriptDrawer";
import { unlockSpeechSynthesis } from "@/lib/voice/audio-utils";
import { createVoiceAdapter } from "@/lib/voice/factory";
import type {
  AnswerDepth,
  InterviewMode,
  VoiceProviderId,
  VoiceSessionAdapter,
  VoiceSessionState,
  VoiceTranscriptTurn,
} from "@/lib/voice/types";

interface InterviewRoomProps {
  interviewId: string;
  title: string;
  targetRole: string;
  mode: InterviewMode;
  answerDepth: AnswerDepth;
  provider: VoiceProviderId;
  initialTurns: VoiceTranscriptTurn[];
}

export function InterviewRoom({
  interviewId,
  title,
  targetRole,
  mode,
  answerDepth,
  provider,
  initialTurns,
}: InterviewRoomProps) {
  const router = useRouter();

  const [sessionState, setSessionState] = useState<VoiceSessionState>("idle");
  const [turns, setTurns] = useState<VoiceTranscriptTurn[]>(initialTurns);
  const [partialUser, setPartialUser] = useState("");
  const [partialMazy, setPartialMazy] = useState("");
  const [speakingLevel, setSpeakingLevel] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [muted, setMuted] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);
  const [textDraft, setTextDraft] = useState("");

  const adapterRef = useRef<VoiceSessionAdapter | null>(null);
  const startedRef = useRef(false);

  // Auto-dismiss transient error toast after 8s
  useEffect(() => {
    if (!errorToast) return;
    const timer = window.setTimeout(() => setErrorToast(null), 8000);
    return () => window.clearTimeout(timer);
  }, [errorToast]);

  // Elapsed session clock while active
  useEffect(() => {
    if (
      sessionState === "idle" ||
      sessionState === "ended" ||
      sessionState === "error"
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sessionState]);

  // Clean teardown on unmount
  useEffect(() => {
    return () => {
      void adapterRef.current?.stop();
    };
  }, []);

  const persistTurn = useCallback(
    async (turn: VoiceTranscriptTurn) => {
      try {
        await fetch(`/api/interviews/${interviewId}/turns`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(turn),
        });
      } catch {
        // Non-fatal background persistence; final report uses all saved turns
      }
    },
    [interviewId]
  );

  async function startVoiceSession() {
    // Unlock browser TTS inside the synchronous user click gesture
    unlockSpeechSynthesis();

    if (startedRef.current) return;
    startedRef.current = true;
    setErrorToast(null);

    await fetch(`/api/interviews/${interviewId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "active" }),
    }).catch(() => undefined);

    const adapter = createVoiceAdapter(provider);
    adapterRef.current = adapter;

    try {
      await adapter.start(
        {
          interviewId,
          mode,
          answerDepth,
          targetRole,
          initialHistory: turns.map((t) => ({
            speaker: t.speaker,
            content: t.content,
          })),
        },
        {
          onStateChange: (next) => setSessionState(next),
          onTurn: (turn) => {
            setTurns((prev) => [...prev, turn]);
            void persistTurn(turn);
          },
          onPartialText: (speaker, text) => {
            if (speaker === "user") {
              setPartialUser(text);
            } else {
              setPartialMazy(text);
            }
          },
          onSpeakingLevel: (level) => setSpeakingLevel(level),
          onMicLevel: (level) => setMicLevel(level),
          onError: (msg) => setErrorToast(msg),
        }
      );
    } catch (err) {
      startedRef.current = false;
      setErrorToast(
        err instanceof Error
          ? err.message
          : "Unable to start voice interview session."
      );
    }
  }

  function handleToggleMute() {
    unlockSpeechSynthesis();
    const nextMuted = !muted;
    setMuted(nextMuted);

    // If user clicks "Unmute Mic" before starting or before Mazy greeted, trigger greeting immediately
    if (!nextMuted) {
      if (!adapterRef.current || sessionState === "idle" || sessionState === "error") {
        void startVoiceSession();
        return;
      }
      adapterRef.current.setMuted(false);
      const hasMazySpoken = turns.some((t) => t.speaker === "mazy");
      if (!hasMazySpoken && !partialMazy) {
        void adapterRef.current.triggerGreeting();
      }
      return;
    }

    adapterRef.current?.setMuted(true);
  }

  async function handleReplayMazyAudio() {
    unlockSpeechSynthesis();
    setErrorToast(null);

    const lastMazyTurn = [...turns].reverse().find((t) => t.speaker === "mazy");

    if (!adapterRef.current || sessionState === "idle" || sessionState === "error") {
      await startVoiceSession();
      if (lastMazyTurn?.content && adapterRef.current) {
        await (adapterRef.current as VoiceSessionAdapter).replayLastAudio(
          lastMazyTurn.content
        );
      }
      return;
    }

    try {
      await adapterRef.current.replayLastAudio(lastMazyTurn?.content);
    } catch (err) {
      setErrorToast(
        err instanceof Error
          ? err.message
          : "Unable to replay Mazy's voice audio."
      );
    }
  }

  function handleInterrupt() {
    adapterRef.current?.interrupt();
  }

  async function handleSendText(e: React.FormEvent) {
    e.preventDefault();
    unlockSpeechSynthesis();
    const trimmed = textDraft.trim();
    if (!trimmed || !adapterRef.current) return;
    setTextDraft("");
    await adapterRef.current.sendTextMessage(trimmed);
  }

  async function handleEndAndEvaluate() {
    setCompleting(true);
    setErrorToast(null);

    try {
      await adapterRef.current?.stop();
      const res = await fetch(`/api/interviews/${interviewId}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ durationSeconds: elapsedSec }),
      });

      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          payload.error || "Failed to generate evaluation report."
        );
      }

      router.push(`/reports/${interviewId}`);
      router.refresh();
    } catch (err) {
      setErrorToast(
        err instanceof Error
          ? err.message
          : "Unable to complete interview right now."
      );
      setCompleting(false);
    }
  }

  const mins = Math.floor(elapsedSec / 60);
  const secs = elapsedSec % 60;
  const formattedTime = `${mins.toString().padStart(2, "0")}:${secs
    .toString()
    .padStart(2, "0")}`;

  const lastMazyMessage = [...turns]
    .reverse()
    .find((t) => t.speaker === "mazy")?.content;

  const activeCaption =
    partialMazy ||
    (sessionState === "speaking" || sessionState === "listening"
      ? lastMazyMessage
      : undefined);

  const canInterrupt =
    sessionState === "speaking" || sessionState === "thinking";
  const isRunning =
    sessionState !== "idle" &&
    sessionState !== "ended" &&
    sessionState !== "error";
  const canReplay = Boolean(lastMazyMessage || isRunning);

  return (
    <div className="space-y-6">
      {/* Floating Error Toast for Groq STT / LLM / TTS failures */}
      {errorToast && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed right-5 top-5 z-50 flex max-w-md items-start gap-3 rounded-2xl border border-rose-500/50 bg-slate-950/95 px-4 py-3.5 text-sm text-rose-100 shadow-2xl backdrop-blur"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
          <div className="flex-1">
            <p className="font-semibold text-rose-200">Voice Session Issue</p>
            <p className="mt-0.5 text-xs leading-relaxed text-rose-100/90">
              {errorToast}
            </p>
          </div>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setErrorToast(null)}
            className="rounded-lg p-1 text-rose-300 transition hover:bg-rose-500/20 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Top session bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-800 bg-slate-900/75 px-6 py-4">
        <div>
          <h1 className="text-lg font-bold text-white sm:text-xl">{title}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-0.5 font-semibold uppercase text-indigo-200">
              {mode}
            </span>
            <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 font-semibold uppercase text-emerald-200">
              {answerDepth} depth
            </span>
            <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 font-mono text-[11px] text-slate-400">
              {provider === "groq_pipeline" ? "Groq + Web TTS" : "Gemini Live"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 font-mono text-sm font-semibold text-slate-200">
            {formattedTime}
          </div>
          <button
            type="button"
            disabled={completing}
            onClick={() => void handleEndAndEvaluate()}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-rose-500/20 transition hover:bg-rose-400 disabled:opacity-60"
          >
            {completing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Evaluating...
              </>
            ) : (
              <>
                <PhoneOff className="h-4 w-4" />
                End &amp; Score
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main studio stage + transcript */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-3xl border border-slate-800 bg-gradient-to-b from-slate-900/90 to-slate-950/90 p-6 sm:p-8 lg:col-span-7">
          <div className="my-auto flex flex-col items-center py-4">
            <MazyAvatar
              state={sessionState}
              speakingLevel={speakingLevel}
              caption={activeCaption}
            />
          </div>

          {/* Controls & Live Mic Meter */}
          <div className="mt-6 space-y-4 border-t border-slate-800/80 pt-5">
            <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950/75 px-4 py-2.5">
              <Volume2 className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="text-xs font-medium text-slate-400">
                Your Mic
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-75 ${
                    muted
                      ? "bg-slate-600"
                      : micLevel > 0.2
                        ? "bg-emerald-400"
                        : "bg-indigo-400"
                  }`}
                  style={{
                    width: `${muted ? 0 : Math.round(micLevel * 100)}%`,
                  }}
                />
              </div>
              <span className="w-20 text-right font-mono text-[11px] text-slate-400">
                {muted
                  ? "MUTED"
                  : isRunning
                    ? "VAD READY"
                    : "STANDBY"}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              {sessionState === "idle" || sessionState === "error" ? (
                <button
                  type="button"
                  onClick={() => void startVoiceSession()}
                  className="inline-flex items-center gap-2 rounded-2xl bg-indigo-500 px-6 py-3 text-sm font-semibold text-white shadow-xl shadow-indigo-500/25 transition hover:bg-indigo-400"
                >
                  <Play className="h-4 w-4" />
                  Start Session
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
                      muted
                        ? "border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
                        : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                    }`}
                  >
                    {muted ? (
                      <>
                        <MicOff className="h-4 w-4" />
                        Unmute Mic
                      </>
                    ) : (
                      <>
                        <Mic className="h-4 w-4 text-emerald-400" />
                        Mute Mic
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={!canInterrupt}
                    onClick={handleInterrupt}
                    className="inline-flex items-center gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-sm font-semibold text-amber-200 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Hand className="h-4 w-4" />
                    Interrupt Mazy
                  </button>
                </>
              )}

              <button
                type="button"
                disabled={!canReplay}
                onClick={() => void handleReplayMazyAudio()}
                className="inline-flex items-center gap-2 rounded-2xl border border-indigo-400/35 bg-indigo-500/10 px-4 py-3 text-sm font-semibold text-indigo-200 transition hover:bg-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RotateCcw className="h-4 w-4" />
                Replay Mazy Audio
              </button>
            </div>

            {isRunning && (
              <form onSubmit={handleSendText} className="flex gap-2">
                <input
                  type="text"
                  value={textDraft}
                  onChange={(e) => setTextDraft(e.target.value)}
                  placeholder="Optional: type a response or clarification instead of speaking..."
                  className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!textDraft.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="h-[580px] lg:col-span-5">
          <TranscriptDrawer
            turns={turns}
            partialUser={partialUser}
            partialMazy={partialMazy}
          />
        </div>
      </div>
    </div>
  );
}
