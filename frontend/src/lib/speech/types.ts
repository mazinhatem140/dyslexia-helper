import type { WordToken } from "../segment";

export type PlaybackStatus = "idle" | "playing" | "paused";

export interface SpeechCallbacks {
  onStatusChange?: (status: PlaybackStatus) => void;
  onSentenceChange?: (sentenceIndex: number) => void;
  onWordChange?: (word: WordToken | null) => void;
  onWordTimingFallback?: () => void;
  onDeviceFailed?: (sentenceIndex: number, reason: string) => void;
  onCloudFailed?: (sentenceIndex: number, reason: string) => void;
  onComplete?: () => void;
}

export interface SpeechPlayer {
  playFrom(sentenceIndex: number): void;
  pause(): void;
  resume(): void;
  stop(): void;
  setRate(rate: number): void;
  dispose(): void;
}
