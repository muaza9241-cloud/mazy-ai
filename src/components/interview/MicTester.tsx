"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Volume2 } from "lucide-react";

interface MicTesterProps {
  selectedDeviceId?: string;
  onDeviceChange?: (deviceId: string) => void;
}

export function MicTester({
  selectedDeviceId,
  onDeviceChange,
}: MicTesterProps) {
  const [testing, setTesting] = useState(false);
  const [level, setLevel] = useState(0);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [error, setError] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  function stopTest() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (ctxRef.current && ctxRef.current.state !== "closed") {
      void ctxRef.current.close().catch(() => undefined);
    }
    ctxRef.current = null;
    setTesting(false);
    setLevel(0);
  }

  useEffect(() => {
    return () => {
      stopTest();
    };
  }, []);

  async function startTest(deviceIdOverride?: string) {
    stopTest();
    setError(null);

    try {
      const targetDevice = deviceIdOverride ?? selectedDeviceId;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          ...(targetDevice ? { deviceId: { exact: targetDevice } } : {}),
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      streamRef.current = stream;

      const allDevices = await navigator.mediaDevices.enumerateDevices();
      const audioInputs = allDevices.filter((d) => d.kind === "audioinput");
      setDevices(audioInputs);

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      ctxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      const buffer = new Float32Array(analyser.fftSize);
      setTesting(true);

      const updateMeter = () => {
        analyser.getFloatTimeDomainData(buffer);
        let sum = 0;
        for (let i = 0; i < buffer.length; i++) {
          sum += buffer[i] * buffer[i];
        }
        const rms = Math.sqrt(sum / buffer.length);
        setLevel(Math.min(1, rms * 10));
        rafRef.current = requestAnimationFrame(updateMeter);
      };

      rafRef.current = requestAnimationFrame(updateMeter);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Microphone permission was denied or no mic was found."
      );
      stopTest();
    }
  }

  const percent = Math.round(level * 100);

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-xl ${
              testing
                ? "bg-emerald-500/15 text-emerald-300"
                : "bg-slate-800 text-slate-400"
            }`}
          >
            {testing ? (
              <Mic className="h-4 w-4" />
            ) : (
              <MicOff className="h-4 w-4" />
            )}
          </div>
          <div>
            <p className="text-sm font-semibold text-white">
              Microphone Level Tester
            </p>
            <p className="text-xs text-slate-400">
              {testing
                ? percent > 12
                  ? "Strong clear input detected"
                  : "Speak naturally to test your mic"
                : "Check your microphone before entering the room"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => (testing ? stopTest() : void startTest())}
          className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
            testing
              ? "border border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
              : "border border-indigo-400/30 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25"
          }`}
        >
          {testing ? "Stop Mic Test" : "Test Microphone"}
        </button>
      </div>

      {/* Live level bar */}
      <div className="mt-3.5 flex items-center gap-3">
        <Volume2 className="h-4 w-4 shrink-0 text-slate-500" />
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-75 ${
              percent > 75
                ? "bg-amber-400"
                : percent > 15
                  ? "bg-emerald-400"
                  : "bg-indigo-400"
            }`}
            style={{ width: `${Math.max(testing ? 4 : 0, percent)}%` }}
          />
        </div>
        <span className="w-10 text-right font-mono text-xs text-slate-400">
          {percent}%
        </span>
      </div>

      {devices.length > 1 && onDeviceChange && (
        <div className="mt-3">
          <select
            value={selectedDeviceId ?? ""}
            onChange={(e) => {
              onDeviceChange(e.target.value);
              if (testing) {
                void startTest(e.target.value);
              }
            }}
            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">Default System Microphone</option>
            {devices.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || `Microphone (${d.deviceId.slice(0, 6)})`}
              </option>
            ))}
          </select>
        </div>
      )}

      {error && (
        <p className="mt-2.5 text-xs text-rose-300" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
