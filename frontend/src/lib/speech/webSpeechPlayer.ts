import { wordAtOffset, type SentenceSegment } from "../segment";
import type { SpeechCallbacks, SpeechPlayer } from "./types";

export interface SpeechEngineLike {
  speak(utterance: SpeechUtteranceLike): void;
  cancel(): void;
  getVoices?(): Array<{ lang: string; name: string }>;
}

export interface SpeechUtteranceLike {
  text: string;
  lang: string;
  rate: number;
  voice?: unknown;
  onstart?: (() => void) | null;
  onboundary?: ((event: { charIndex: number; name?: string }) => void) | null;
  onend?: (() => void) | null;
  onerror?: ((event: { error?: string }) => void) | null;
}

export type UtteranceFactory = (text: string) => SpeechUtteranceLike;

function hasBrowserSpeechSupport(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.speechSynthesis?.speak === "function" &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

function createBrowserEngine(): SpeechEngineLike {
  const synth =
    typeof window !== "undefined" && "speechSynthesis" in window
      ? window.speechSynthesis
      : undefined;
  return {
    speak: (u) => synth?.speak(u as unknown as SpeechSynthesisUtterance),
    cancel: () => synth?.cancel(),
    getVoices: () => synth?.getVoices() ?? [],
  };
}

function defaultUtteranceFactory(text: string): SpeechUtteranceLike {
  return new SpeechSynthesisUtterance(text) as unknown as SpeechUtteranceLike;
}

/**
 * Sentence-by-sentence browser SpeechSynthesis player.
 * Uses a generation counter so late events from cancelled utterances are ignored,
 * remembers the active sentence on pause, and reports `onDeviceFailed` if the
 * browser has no working speech engine (e.g. embedded WebViews).
 */
export class WebSpeechPlayer implements SpeechPlayer {
  private readonly sentences: SentenceSegment[];
  private readonly callbacks: SpeechCallbacks;
  private readonly engine: SpeechEngineLike;
  private readonly makeUtterance: UtteranceFactory;
  private readonly customEngineProvided: boolean;
  private readonly watchdogMs: number;
  private readonly minSpeechDurationMs: number;
  private rate: number;
  private currentIndex = 0;
  private generation = 0;
  private status: "idle" | "playing" | "paused" = "idle";
  private disposed = false;
  private fallbackNotified = false;
  private watchdogTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    sentences: SentenceSegment[],
    callbacks: SpeechCallbacks,
    options?: {
      rate?: number;
      engine?: SpeechEngineLike;
      utteranceFactory?: UtteranceFactory;
      watchdogMs?: number;
      minSpeechDurationMs?: number;
    }
  ) {
    this.sentences = sentences;
    this.callbacks = callbacks;
    this.rate = options?.rate ?? 1.0;
    this.customEngineProvided = Boolean(options?.engine);
    this.engine = options?.engine ?? createBrowserEngine();
    this.makeUtterance = options?.utteranceFactory ?? defaultUtteranceFactory;
    this.watchdogMs = options?.watchdogMs ?? (this.customEngineProvided ? 0 : 1200);
    this.minSpeechDurationMs =
      options?.minSpeechDurationMs ?? (this.customEngineProvided ? 0 : 120);
  }

  playFrom(sentenceIndex: number): void {
    if (this.disposed || this.sentences.length === 0) return;
    const clamped = Math.max(0, Math.min(this.sentences.length - 1, sentenceIndex));

    if (!this.customEngineProvided && !hasBrowserSpeechSupport()) {
      this.status = "idle";
      this.callbacks.onStatusChange?.("idle");
      this.callbacks.onDeviceFailed?.(clamped, "Browser speech synthesis is unavailable.");
      return;
    }

    this.generation += 1;
    this.clearWatchdog();
    this.engine.cancel();
    this.currentIndex = clamped;
    this.status = "playing";
    this.callbacks.onStatusChange?.("playing");
    this.speakCurrent(this.generation);
  }

  pause(): void {
    if (this.disposed || this.status !== "playing") return;
    this.generation += 1;
    this.clearWatchdog();
    this.engine.cancel();
    this.status = "paused";
    this.callbacks.onStatusChange?.("paused");
  }

  resume(): void {
    if (this.disposed || this.status !== "paused") return;
    this.playFrom(this.currentIndex);
  }

  stop(): void {
    if (this.disposed) return;
    this.generation += 1;
    this.clearWatchdog();
    this.engine.cancel();
    this.currentIndex = 0;
    this.status = "idle";
    this.callbacks.onWordChange?.(null);
    this.callbacks.onStatusChange?.("idle");
  }

  setRate(rate: number): void {
    this.rate = Math.max(0.5, Math.min(2.0, rate));
    if (this.status === "playing") {
      this.playFrom(this.currentIndex);
    }
  }

  dispose(): void {
    this.stop();
    this.disposed = true;
  }

  private clearWatchdog(): void {
    if (this.watchdogTimer !== null) {
      clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
  }

  private failDevice(gen: number, reason: string): void {
    if (this.disposed || gen !== this.generation) return;
    this.clearWatchdog();
    this.generation += 1;
    this.engine.cancel();
    const failedAt = this.currentIndex;
    this.status = "idle";
    this.callbacks.onWordChange?.(null);
    this.callbacks.onStatusChange?.("idle");
    this.callbacks.onDeviceFailed?.(failedAt, reason);
  }

  private speakCurrent(gen: number): void {
    if (this.disposed || gen !== this.generation) return;
    const sentence = this.sentences[this.currentIndex];
    if (!sentence) {
      this.clearWatchdog();
      this.status = "idle";
      this.callbacks.onWordChange?.(null);
      this.callbacks.onStatusChange?.("idle");
      this.callbacks.onComplete?.();
      return;
    }

    this.callbacks.onSentenceChange?.(this.currentIndex);
    this.callbacks.onWordChange?.(sentence.words[0] ?? null);

    let sawActivity = false;
    let sawBoundary = false;
    const spokenAt = Date.now();
    const utterance = this.makeUtterance(sentence.text);
    utterance.lang = sentence.lang === "ar" ? "ar-EG" : "en-US";
    utterance.rate = this.rate;

    const voices = this.engine.getVoices?.() ?? [];
    const targetPrefix = sentence.lang === "ar" ? "ar" : "en";
    const matchingVoice = voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix));
    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }

    if (this.watchdogMs > 0) {
      this.clearWatchdog();
      this.watchdogTimer = setTimeout(() => {
        if (!sawActivity) {
          this.failDevice(gen, "Device voice did not start.");
        }
      }, this.watchdogMs);
    }

    utterance.onstart = () => {
      if (gen !== this.generation || this.status !== "playing") return;
      sawActivity = true;
      this.clearWatchdog();
    };

    utterance.onboundary = (event) => {
      if (gen !== this.generation || this.status !== "playing") return;
      sawActivity = true;
      this.clearWatchdog();
      if (event.name && event.name !== "word") return;
      sawBoundary = true;
      const word = wordAtOffset(sentence.words, event.charIndex);
      if (word) {
        this.callbacks.onWordChange?.(word);
      }
    };

    utterance.onend = () => {
      if (gen !== this.generation || this.status !== "playing") return;
      sawActivity = true;
      this.clearWatchdog();
      if (
        this.minSpeechDurationMs > 0 &&
        !sawBoundary &&
        sentence.text.trim().length > 10 &&
        Date.now() - spokenAt < this.minSpeechDurationMs
      ) {
        this.failDevice(gen, "Device voice completed instantaneously without speaking.");
        return;
      }
      if (!sawBoundary && sentence.words.length > 1 && !this.fallbackNotified) {
        this.fallbackNotified = true;
        this.callbacks.onWordTimingFallback?.();
      }
      this.currentIndex += 1;
      if (this.currentIndex >= this.sentences.length) {
        this.status = "idle";
        this.currentIndex = 0;
        this.callbacks.onWordChange?.(null);
        this.callbacks.onStatusChange?.("idle");
        this.callbacks.onComplete?.();
        return;
      }
      this.speakCurrent(gen);
    };

    utterance.onerror = (event) => {
      this.failDevice(gen, event?.error ?? "Device speech error");
    };

    try {
      this.engine.speak(utterance);
    } catch (err) {
      this.failDevice(gen, String(err));
    }
  }
}
