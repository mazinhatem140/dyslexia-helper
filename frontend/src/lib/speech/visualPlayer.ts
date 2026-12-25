import type { SentenceSegment } from "../segment";
import type { SpeechCallbacks, SpeechPlayer } from "./types";

/**
 * Audio-free timed reading highlight player so word-by-word and sentence-by-sentence
 * pacing still works when both browser SpeechSynthesis and online TTS are unavailable.
 */
export class VisualPacingPlayer implements SpeechPlayer {
  private readonly sentences: SentenceSegment[];
  private readonly callbacks: SpeechCallbacks;
  private rate: number;
  private sentenceIndex = 0;
  private wordIndex = 0;
  private status: "idle" | "playing" | "paused" = "idle";
  private disposed = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(sentences: SentenceSegment[], callbacks: SpeechCallbacks, rate = 1.0) {
    this.sentences = sentences;
    this.callbacks = callbacks;
    this.rate = rate;
  }

  playFrom(sentenceIndex: number): void {
    if (this.disposed || this.sentences.length === 0) return;
    this.clearTimer();
    this.sentenceIndex = Math.max(0, Math.min(this.sentences.length - 1, sentenceIndex));
    this.wordIndex = 0;
    this.status = "playing";
    this.callbacks.onStatusChange?.("playing");
    this.step();
  }

  pause(): void {
    if (this.disposed || this.status !== "playing") return;
    this.clearTimer();
    this.status = "paused";
    this.callbacks.onStatusChange?.("paused");
  }

  resume(): void {
    if (this.disposed || this.status !== "paused") return;
    this.status = "playing";
    this.callbacks.onStatusChange?.("playing");
    this.step();
  }

  stop(): void {
    if (this.disposed) return;
    this.clearTimer();
    this.sentenceIndex = 0;
    this.wordIndex = 0;
    this.status = "idle";
    this.callbacks.onWordChange?.(null);
    this.callbacks.onStatusChange?.("idle");
  }

  setRate(rate: number): void {
    this.rate = Math.max(0.5, Math.min(2.0, rate));
  }

  dispose(): void {
    this.stop();
    this.disposed = true;
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private step(): void {
    if (this.disposed || this.status !== "playing") return;
    const sentence = this.sentences[this.sentenceIndex];
    if (!sentence) {
      this.status = "idle";
      this.callbacks.onWordChange?.(null);
      this.callbacks.onStatusChange?.("idle");
      this.callbacks.onComplete?.();
      return;
    }

    this.callbacks.onSentenceChange?.(this.sentenceIndex);
    const word = sentence.words[this.wordIndex] ?? null;
    this.callbacks.onWordChange?.(word);

    const delayMs = Math.round(380 / this.rate);
    this.timer = setTimeout(() => {
      if (this.disposed || this.status !== "playing") return;
      if (this.wordIndex + 1 < sentence.words.length) {
        this.wordIndex += 1;
        this.step();
      } else {
        this.sentenceIndex += 1;
        this.wordIndex = 0;
        if (this.sentenceIndex >= this.sentences.length) {
          this.status = "idle";
          this.sentenceIndex = 0;
          this.callbacks.onWordChange?.(null);
          this.callbacks.onStatusChange?.("idle");
          this.callbacks.onComplete?.();
        } else {
          this.step();
        }
      }
    }, delayMs);
  }
}
