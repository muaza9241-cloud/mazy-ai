export type InterviewMode = "prep" | "mock" | "tough";
export type AnswerDepth = "short" | "standard" | "deep";
export type VoiceProviderId = "groq_pipeline" | "gemini_live";

export type VoiceSessionState =
  | "idle"
  | "connecting"
  | "listening"
  | "thinking"
  | "speaking"
  | "error"
  | "ended";

export interface VoiceTranscriptTurn {
  turnIndex: number;
  speaker: "user" | "mazy";
  content: string;
  wasInterrupted: boolean;
  startOffsetMs?: number;
  endOffsetMs?: number;
}

export interface VoiceSessionStartConfig {
  interviewId: string;
  mode: InterviewMode;
  answerDepth: AnswerDepth;
  targetRole: string;
  initialHistory?: Array<{ speaker: "user" | "mazy"; content: string }>;
  micDeviceId?: string;
}

export interface VoiceAdapterCallbacks {
  onStateChange: (state: VoiceSessionState) => void;
  onTurn: (turn: VoiceTranscriptTurn) => void;
  onPartialText: (speaker: "user" | "mazy", text: string) => void;
  onSpeakingLevel: (level: number) => void;
  onMicLevel: (level: number) => void;
  onError: (message: string) => void;
}

export interface VoiceSessionAdapter {
  readonly providerId: VoiceProviderId;
  start(
    config: VoiceSessionStartConfig,
    callbacks: VoiceAdapterCallbacks
  ): Promise<void>;
  interrupt(): void;
  setMuted(muted: boolean): void;
  sendTextMessage(text: string): Promise<void>;
  triggerGreeting(): Promise<void>;
  replayLastAudio(fallbackText?: string): Promise<void>;
  stop(): Promise<void>;
}

export const MODE_META: Record<
  InterviewMode,
  {
    label: string;
    tagline: string;
    description: string;
    badgeColor: string;
  }
> = {
  prep: {
    label: "Prep Mode",
    tagline: "Guided coaching & hints",
    description:
      "Warm, collaborative practice. Mazy breaks down questions, offers gentle hints when you stall, and explains strong framing.",
    badgeColor: "emerald",
  },
  mock: {
    label: "Mock Mode",
    tagline: "Realistic internship screen",
    description:
      "Balanced, realistic technical & behavioral screening. Mazy listens closely, asks natural follow-ups, and keeps pace.",
    badgeColor: "indigo",
  },
  tough: {
    label: "Tough Mode",
    tagline: "High-bar stress probing",
    description:
      "Rigorous engineering bar. Mazy challenges vague claims, probes edge cases and trade-offs, and expects crisp justification.",
    badgeColor: "amber",
  },
};

export const DEPTH_META: Record<
  AnswerDepth,
  {
    label: string;
    summary: string;
    targetSentences: string;
  }
> = {
  short: {
    label: "Short",
    summary: "Snappy 1–2 sentence turns for rapid drills",
    targetSentences: "1–2 concise sentences",
  },
  standard: {
    label: "Standard",
    summary: "Natural 2–4 sentence conversational pacing",
    targetSentences: "2–4 conversational sentences",
  },
  deep: {
    label: "Deep",
    summary: "Detailed technical probing & thorough feedback",
    targetSentences: "4–6 focused sentences with concrete depth",
  },
};
