import {
  computeRms,
  downsampleFloat32,
  encodeWavFromFloat32,
  pickFemaleEnglishVoice,
  waitForSpeechVoices,
} from "../audio-utils";
import type {
  VoiceAdapterCallbacks,
  VoiceSessionAdapter,
  VoiceSessionStartConfig,
  VoiceSessionState,
} from "../types";

const TARGET_SAMPLE_RATE = 16000;
const SPEECH_START_RMS = 0.022;
const SPEECH_CONTINUE_RMS = 0.014;
const BARGE_IN_RMS = 0.05;
const BARGE_IN_HOLD_MS = 220;
const SILENCE_HANGOVER_MS = 950;
const MIN_UTTERANCE_MS = 420;
const MAX_UTTERANCE_MS = 30000;
const PRE_ROLL_CHUNKS = 4;

interface ConversationEntry {
  speaker: "user" | "mazy";
  content: string;
}

export class GroqPipelineVoiceAdapter implements VoiceSessionAdapter {
  readonly providerId = "groq_pipeline" as const;

  private config: VoiceSessionStartConfig | null = null;
  private callbacks: VoiceAdapterCallbacks | null = null;
  private state: VoiceSessionState = "idle";
  private muted = false;
  private stopped = false;

  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;

  private preRollChunks: Float32Array[] = [];
  private recordedChunks: Float32Array[] = [];
  private isCapturingSpeech = false;
  private speechStartedAt = 0;
  private lastVoiceAt = 0;
  private bargeInSince = 0;

  private history: ConversationEntry[] = [];
  private nextTurnIndex = 0;
  private sessionStartTime = 0;
  private hasGreeted = false;

  private abortController: AbortController | null = null;
  private ttsQueue: string[] = [];
  private isSpeakingTts = false;
  private activeAiText = "";
  private activeAiStartOffset = 0;
  private aiTurnCommitted = false;
  private streamFinished = false;
  private lastSpokenMazyText = "";

  private speechGeneration = 0;
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private utteranceWatchdogTimer: number | null = null;
  private speakingAnimationTimer: number | null = null;
  private wordPulseBoost = 0;

  async start(
    config: VoiceSessionStartConfig,
    callbacks: VoiceAdapterCallbacks
  ): Promise<void> {
    this.config = config;
    this.callbacks = callbacks;
    this.stopped = false;
    this.sessionStartTime = Date.now();
    this.history = [...(config.initialHistory ?? [])];
    this.nextTurnIndex = this.history.length;
    this.hasGreeted = this.history.some((entry) => entry.speaker === "mazy");
    const lastMazyEntry = [...this.history]
      .reverse()
      .find((entry) => entry.speaker === "mazy");
    if (lastMazyEntry) {
      this.lastSpokenMazyText = lastMazyEntry.content;
    }

    this.setState("connecting");

    try {
      await this.initMicrophone(config.micDeviceId);
      // Preload browser speech voices asynchronously
      void waitForSpeechVoices();

      if (!this.hasGreeted) {
        await this.requestGreeting();
      } else {
        this.setState("listening");
      }
    } catch (err) {
      this.setState("error");
      this.callbacks?.onError(
        err instanceof Error
          ? err.message
          : "Unable to access microphone or start session."
      );
      throw err;
    }
  }

  private setState(next: VoiceSessionState) {
    if (this.stopped && next !== "ended") return;
    this.state = next;
    this.callbacks?.onStateChange(next);
  }

  private async initMicrophone(deviceId?: string) {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      throw new Error(
        "Microphone access requires a secure browser context (localhost or HTTPS)."
      );
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });
    this.mediaStream = stream;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    this.audioContext = ctx;

    const source = ctx.createMediaStreamSource(stream);
    const processor = ctx.createScriptProcessor(4096, 1, 1);

    // Zero-gain sink keeps ScriptProcessorNode active without audio feedback
    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;

    processor.onaudioprocess = (event) => {
      if (this.stopped) return;
      const input = event.inputBuffer.getChannelData(0);
      this.handleMicFrame(new Float32Array(input), ctx.sampleRate);
    };

    source.connect(processor);
    processor.connect(silentGain);
    silentGain.connect(ctx.destination);

    this.sourceNode = source;
    this.processorNode = processor;
  }

  private handleMicFrame(rawFrame: Float32Array, sampleRate: number) {
    if (this.muted) {
      this.callbacks?.onMicLevel(0);
      return;
    }

    const downsampled = downsampleFloat32(
      rawFrame,
      sampleRate,
      TARGET_SAMPLE_RATE
    );
    const rms = computeRms(downsampled);
    const normalizedLevel = Math.min(1, rms * 10);
    this.callbacks?.onMicLevel(normalizedLevel);

    this.preRollChunks.push(downsampled);
    if (this.preRollChunks.length > PRE_ROLL_CHUNKS) {
      this.preRollChunks.shift();
    }

    const now = performance.now();

    // Browser VAD barge-in while Mazy is thinking or speaking
    if (this.state === "speaking" || this.state === "thinking") {
      if (rms >= BARGE_IN_RMS) {
        if (this.bargeInSince === 0) {
          this.bargeInSince = now;
        } else if (now - this.bargeInSince >= BARGE_IN_HOLD_MS) {
          this.bargeInSince = 0;
          this.interrupt();
          this.beginSpeechCapture(now);
          this.recordedChunks.push(downsampled);
        }
      } else {
        this.bargeInSince = 0;
      }
      return;
    }

    if (this.state !== "listening") {
      return;
    }

    if (!this.isCapturingSpeech) {
      if (rms >= SPEECH_START_RMS) {
        this.beginSpeechCapture(now);
        this.recordedChunks.push(downsampled);
      }
      return;
    }

    this.recordedChunks.push(downsampled);
    if (rms >= SPEECH_CONTINUE_RMS) {
      this.lastVoiceAt = now;
    }

    const silenceDuration = now - this.lastVoiceAt;
    const totalDuration = now - this.speechStartedAt;

    if (
      silenceDuration >= SILENCE_HANGOVER_MS ||
      totalDuration >= MAX_UTTERANCE_MS
    ) {
      this.finishSpeechCapture(totalDuration);
    }
  }

  private beginSpeechCapture(now: number) {
    this.isCapturingSpeech = true;
    this.speechStartedAt = now;
    this.lastVoiceAt = now;
    this.recordedChunks = [...this.preRollChunks];
    this.callbacks?.onPartialText("user", "Listening...");
  }

  private finishSpeechCapture(durationMs: number) {
    const chunks = this.recordedChunks;
    this.isCapturingSpeech = false;
    this.recordedChunks = [];

    if (durationMs < MIN_UTTERANCE_MS || chunks.length === 0) {
      this.callbacks?.onPartialText("user", "");
      return;
    }

    const totalLength = chunks.reduce((sum, c) => sum + c.length, 0);
    const merged = new Float32Array(totalLength);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }

    const wavBlob = encodeWavFromFloat32(merged, TARGET_SAMPLE_RATE);
    void this.sendAudioTurn(wavBlob, durationMs);
  }

  async triggerGreeting(): Promise<void> {
    if (!this.config || this.stopped || this.hasGreeted) return;
    await this.requestGreeting();
  }

  async replayLastAudio(fallbackText?: string): Promise<void> {
    if (this.stopped) return;
    const textToSpeak = (fallbackText || this.lastSpokenMazyText).trim();
    if (!textToSpeak) {
      if (!this.hasGreeted && this.config) {
        await this.requestGreeting();
      }
      return;
    }

    // Cancel any active TTS without logging an interrupted AI turn
    this.clearTtsPlayback();
    this.streamFinished = false;
    this.aiTurnCommitted = true;

    const sentences = textToSpeak
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (sentences.length === 0) {
      sentences.push(textToSpeak);
    }

    for (const sentence of sentences) {
      this.ttsQueue.push(sentence);
    }
    this.streamFinished = true;
    await this.pumpSpeechQueue();
  }

  private async requestGreeting() {
    if (!this.config || this.stopped) return;
    this.hasGreeted = true;
    this.setState("thinking");

    const formBody = {
      interviewId: this.config.interviewId,
      mode: this.config.mode,
      answerDepth: this.config.answerDepth,
      targetRole: this.config.targetRole,
      history: this.history,
      action: "greet",
    };

    await this.streamGroqTurn((signal) =>
      fetch("/api/voice/groq-turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formBody),
        signal,
      })
    );
  }

  async sendTextMessage(text: string): Promise<void> {
    const trimmed = text.trim();
    if (!trimmed || !this.config || this.stopped) return;

    if (this.state === "speaking" || this.state === "thinking") {
      this.interrupt();
    }

    const nowOffset = Date.now() - this.sessionStartTime;
    const turnIndex = this.nextTurnIndex++;
    this.history.push({ speaker: "user", content: trimmed });
    this.callbacks?.onTurn({
      turnIndex,
      speaker: "user",
      content: trimmed,
      wasInterrupted: false,
      startOffsetMs: nowOffset,
      endOffsetMs: nowOffset,
    });

    this.setState("thinking");
    await this.streamGroqTurn((signal) =>
      fetch("/api/voice/groq-turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          interviewId: this.config!.interviewId,
          mode: this.config!.mode,
          answerDepth: this.config!.answerDepth,
          targetRole: this.config!.targetRole,
          history: this.history.slice(0, -1),
          action: "text",
          text: trimmed,
        }),
        signal,
      })
    );
  }

  private async sendAudioTurn(wavBlob: Blob, durationMs: number) {
    if (!this.config || this.stopped) return;
    this.setState("thinking");
    this.callbacks?.onPartialText("user", "Transcribing...");

    const startOffset = Math.max(
      0,
      Date.now() - this.sessionStartTime - Math.round(durationMs)
    );

    const formData = new FormData();
    formData.append("audio", wavBlob, "speech.wav");
    formData.append("interviewId", this.config.interviewId);
    formData.append("mode", this.config.mode);
    formData.append("answerDepth", this.config.answerDepth);
    formData.append("targetRole", this.config.targetRole);
    formData.append("history", JSON.stringify(this.history));

    await this.streamGroqTurn(
      (signal) =>
        fetch("/api/voice/groq-turn", {
          method: "POST",
          body: formData,
          signal,
        }),
      startOffset
    );
  }

  private async streamGroqTurn(
    doFetch: (signal: AbortSignal) => Promise<Response>,
    userStartOffsetMs?: number
  ) {
    this.abortController?.abort();
    const controller = new AbortController();
    this.abortController = controller;

    this.clearTtsPlayback();
    this.activeAiText = "";
    this.activeAiStartOffset = Date.now() - this.sessionStartTime;
    this.aiTurnCommitted = false;
    this.streamFinished = false;

    let sentenceBuffer = "";

    const handleNdjsonLine = (line: string) => {
      if (!line.trim()) return;
      const event = JSON.parse(line) as
        | { type: "user_transcript"; text: string }
        | { type: "ai_delta"; text: string }
        | { type: "ai_done"; text: string }
        | { type: "error"; message: string };

      if (event.type === "error") {
        throw new Error(event.message);
      }

      if (event.type === "user_transcript") {
        const cleanText = event.text.trim();
        this.callbacks?.onPartialText("user", "");
        if (!cleanText) {
          this.setState("listening");
          return "abort_empty" as const;
        }
        const turnIndex = this.nextTurnIndex++;
        this.history.push({ speaker: "user", content: cleanText });
        this.callbacks?.onTurn({
          turnIndex,
          speaker: "user",
          content: cleanText,
          wasInterrupted: false,
          startOffsetMs: userStartOffsetMs,
          endOffsetMs: Date.now() - this.sessionStartTime,
        });
      }

      if (event.type === "ai_delta") {
        this.activeAiText += event.text;
        sentenceBuffer += event.text;
        this.callbacks?.onPartialText("mazy", this.activeAiText);

        const boundaryMatch = sentenceBuffer.match(
          /^([\s\S]{18,}?[.!?\n])\s+([\s\S]*)$/
        );
        if (boundaryMatch) {
          const readySentence = boundaryMatch[1].trim();
          sentenceBuffer = boundaryMatch[2];
          if (readySentence) {
            this.enqueueSpeech(readySentence);
          }
        }
      }

      if (event.type === "ai_done") {
        this.streamFinished = true;
        const remaining = sentenceBuffer.trim();
        sentenceBuffer = "";
        if (remaining) {
          this.enqueueSpeech(remaining);
        }
        if (!this.activeAiText.trim()) {
          this.setState("listening");
        } else if (!this.isSpeakingTts && this.ttsQueue.length === 0) {
          this.commitAiTurn(false);
          this.setState("listening");
        }
      }
    };

    try {
      const response = await doFetch(controller.signal);
      if (!response.ok || !response.body) {
        const errPayload = await response.json().catch(() => ({}));
        throw new Error(
          (errPayload as { error?: string }).error ||
            `Groq voice request failed (${response.status})`
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let ndjsonBuffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        ndjsonBuffer += decoder.decode(value, { stream: true });
        const lines = ndjsonBuffer.split("\n");
        ndjsonBuffer = lines.pop() ?? "";

        for (const line of lines) {
          const outcome = handleNdjsonLine(line);
          if (outcome === "abort_empty") return;
        }
      }

      // Flush any trailing line without newline
      if (ndjsonBuffer.trim()) {
        handleNdjsonLine(ndjsonBuffer);
      }
    } catch (err) {
      if ((err as { name?: string }).name === "AbortError" || this.stopped) {
        return;
      }
      if (!this.history.some((entry) => entry.speaker === "mazy")) {
        this.hasGreeted = false;
      }
      this.callbacks?.onPartialText("user", "");
      this.callbacks?.onError(
        err instanceof Error ? err.message : "Groq voice pipeline error"
      );
      this.setState("listening");
    }
  }

  private enqueueSpeech(sentence: string) {
    if (this.stopped) return;
    this.ttsQueue.push(sentence);
    if (!this.isSpeakingTts) {
      void this.pumpSpeechQueue();
    }
  }

  private async pumpSpeechQueue(): Promise<void> {
    if (this.stopped) return;

    const nextSentence = this.ttsQueue.shift();
    if (!nextSentence) {
      this.isSpeakingTts = false;
      this.activeUtterance = null;
      this.clearUtteranceWatchdog();
      this.stopSpeakingLevelLoop();
      if (this.streamFinished) {
        this.commitAiTurn(false);
        this.setState("listening");
      }
      return;
    }

    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      this.isSpeakingTts = false;
      this.callbacks?.onError(
        "Browser Text-to-Speech (speechSynthesis) is unavailable in this browser."
      );
      this.commitAiTurn(false);
      this.setState("listening");
      return;
    }

    const gen = this.speechGeneration;
    this.isSpeakingTts = true;
    this.setState("speaking");
    this.startSpeakingLevelLoop();

    const voices = await waitForSpeechVoices();
    if (this.stopped || gen !== this.speechGeneration) {
      return;
    }

    const synth = window.speechSynthesis;
    // Always flush any stuck/queued browser utterances before speaking
    synth.cancel();
    synth.resume();

    const utterance = new SpeechSynthesisUtterance(nextSentence);
    const chosenVoice = pickFemaleEnglishVoice(voices);
    if (chosenVoice) {
      utterance.voice = chosenVoice;
      utterance.lang = chosenVoice.lang || "en-US";
    } else {
      utterance.lang = "en-US";
    }
    utterance.rate = 1.02;
    utterance.pitch = 1.04;
    utterance.volume = 1;

    // Hold strong reference so Chromium doesn't GC the utterance mid-speech
    this.activeUtterance = utterance;

    const advanceQueue = () => {
      if (this.stopped || gen !== this.speechGeneration) return;
      this.clearUtteranceWatchdog();
      this.activeUtterance = null;
      void this.pumpSpeechQueue();
    };

    utterance.onboundary = () => {
      if (gen !== this.speechGeneration) return;
      this.wordPulseBoost = 1;
    };

    utterance.onend = () => {
      advanceQueue();
    };

    utterance.onerror = (event) => {
      if (this.stopped || gen !== this.speechGeneration) return;
      const errCode = event.error;
      if (errCode !== "interrupted" && errCode !== "canceled") {
        const message =
          errCode === "not-allowed"
            ? "Browser blocked Mazy's audio. Click 'Replay Mazy Audio' to enable voice playback."
            : `Browser TTS playback failed (${errCode}).`;
        this.callbacks?.onError(message);
      }
      advanceQueue();
    };

    // Watchdog in case a browser speech engine drops onend
    this.clearUtteranceWatchdog();
    const estimatedMs = Math.max(8000, nextSentence.length * 110 + 4000);
    this.utteranceWatchdogTimer = window.setTimeout(() => {
      if (gen === this.speechGeneration && this.isSpeakingTts) {
        synth.cancel();
        advanceQueue();
      }
    }, estimatedMs);

    synth.speak(utterance);
  }

  private clearUtteranceWatchdog() {
    if (this.utteranceWatchdogTimer !== null) {
      window.clearTimeout(this.utteranceWatchdogTimer);
      this.utteranceWatchdogTimer = null;
    }
  }

  private clearTtsPlayback() {
    this.speechGeneration++;
    this.ttsQueue = [];
    this.isSpeakingTts = false;
    this.activeUtterance = null;
    this.clearUtteranceWatchdog();
    this.stopSpeakingLevelLoop();

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  private startSpeakingLevelLoop() {
    if (this.speakingAnimationTimer !== null) return;
    let phase = 0;
    this.speakingAnimationTimer = window.setInterval(() => {
      if (!this.isSpeakingTts) {
        this.callbacks?.onSpeakingLevel(0);
        return;
      }
      phase += 0.45;
      this.wordPulseBoost = Math.max(0.25, this.wordPulseBoost * 0.78);
      const organicWave =
        0.35 +
        0.28 * Math.abs(Math.sin(phase)) +
        0.22 * Math.abs(Math.cos(phase * 1.7));
      const level = Math.min(
        1,
        organicWave * (0.65 + 0.5 * this.wordPulseBoost)
      );
      this.callbacks?.onSpeakingLevel(level);
    }, 60);
  }

  private stopSpeakingLevelLoop() {
    if (this.speakingAnimationTimer !== null) {
      window.clearInterval(this.speakingAnimationTimer);
      this.speakingAnimationTimer = null;
    }
    this.callbacks?.onSpeakingLevel(0);
  }

  private commitAiTurn(wasInterrupted: boolean) {
    if (this.aiTurnCommitted) return;
    const content = this.activeAiText.trim();
    if (!content) return;

    this.aiTurnCommitted = true;
    this.lastSpokenMazyText = content;
    const turnIndex = this.nextTurnIndex++;
    this.history.push({ speaker: "mazy", content });
    this.callbacks?.onPartialText("mazy", "");
    this.callbacks?.onTurn({
      turnIndex,
      speaker: "mazy",
      content,
      wasInterrupted,
      startOffsetMs: this.activeAiStartOffset,
      endOffsetMs: Date.now() - this.sessionStartTime,
    });
  }

  interrupt(): void {
    this.abortController?.abort();
    this.abortController = null;
    this.clearTtsPlayback();

    if (this.activeAiText.trim() && !this.aiTurnCommitted) {
      this.commitAiTurn(true);
    } else {
      this.callbacks?.onPartialText("mazy", "");
    }

    if (!this.stopped) {
      this.setState("listening");
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.isCapturingSpeech = false;
      this.recordedChunks = [];
      this.callbacks?.onMicLevel(0);
      this.callbacks?.onPartialText("user", "");
    }
  }

  async stop(): Promise<void> {
    this.stopped = true;
    this.interrupt();
    this.processorNode?.disconnect();
    this.sourceNode?.disconnect();
    this.mediaStream?.getTracks().forEach((track) => track.stop());
    if (this.audioContext && this.audioContext.state !== "closed") {
      await this.audioContext.close().catch(() => undefined);
    }
    this.state = "ended";
    this.callbacks?.onStateChange("ended");
  }
}
