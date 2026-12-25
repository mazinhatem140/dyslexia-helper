import { api, type TTSTiming } from "../api";
import { wordAtOffset, type SentenceSegment } from "../segment";
import type { SpeechCallbacks, SpeechPlayer } from "./types";

export interface AudioElementLike {
  src: string;
  currentTime: number;
  playbackRate: number;
  play(): Promise<void>;
  pause(): void;
  onended: (() => void) | null;
  onerror: (() => void) | null;
}

export type FetchSentenceFn = (
  sentence: SentenceSegment,
  voiceId: string
) => Promise<{ audioUrl: string; timings: TTSTiming[] }>;

function defaultAudioFactory(): AudioElementLike {
  return new Audio() as unknown as AudioElementLike;
}

function base64ToBlobUrl(base64: string, contentType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return URL.createObjectURL(new Blob([bytes], { type: contentType }));
}

async function defaultFetchSentence(
  sentence: SentenceSegment,
  voiceId: string
): Promise<{ audioUrl: string; timings: TTSTiming[] }> {
  const res = await api.synthesize({
    text: sentence.text,
    lang: sentence.lang,
    voice: voiceId,
  });
  return {
    audioUrl: base64ToBlobUrl(res.audio_base64, res.content_type),
    timings: res.timings,
  };
}

/** Find the last timing whose audioOffsetMs has elapsed. */
export function timingAtMs(timings: TTSTiming[], elapsedMs: number): TTSTiming | null {
  if (timings.length === 0) return null;
  let lo = 0;
  let hi = timings.length - 1;
  let match: TTSTiming | null = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (timings[mid].audio_offset_ms <= elapsedMs) {
      match = timings[mid];
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return match;
}

export class CloudSpeechPlayer implements SpeechPlayer {
  private readonly sentences: SentenceSegment[];
  private readonly callbacks: SpeechCallbacks;
  private readonly voiceEn: string;
  private readonly voiceAr: string;
  private readonly fetchSentence: FetchSentenceFn;
  private readonly audio: AudioElementLike;
  private readonly scheduleTick: (fn: () => void) => number;
  private readonly cancelTick: (id: number) => void;

  private rate: number;
  private currentIndex = 0;
  private generation = 0;
  private status: "idle" | "playing" | "paused" = "idle";
  private disposed = false;
  private tickHandle: number | null = null;
  private currentTimings: TTSTiming[] = [];
  private activeObjectUrls: string[] = [];

  constructor(
    sentences: SentenceSegment[],
    callbacks: SpeechCallbacks,
    options?: {
      rate?: number;
      voiceEn?: string;
      voiceAr?: string;
      fetchSentence?: FetchSentenceFn;
      audio?: AudioElementLike;
      scheduleTick?: (fn: () => void) => number;
      cancelTick?: (id: number) => void;
    }
  ) {
    this.sentences = sentences;
    this.callbacks = callbacks;
    this.rate = options?.rate ?? 1.0;
    this.voiceEn = options?.voiceEn ?? "en-US-JennyNeural";
    this.voiceAr = options?.voiceAr ?? "ar-EG-SalmaNeural";
    this.fetchSentence = options?.fetchSentence ?? defaultFetchSentence;
    this.audio = options?.audio ?? defaultAudioFactory();
    this.scheduleTick =
      options?.scheduleTick ?? ((fn) => window.requestAnimationFrame(fn));
    this.cancelTick =
      options?.cancelTick ?? ((id) => window.cancelAnimationFrame(id));
  }

  playFrom(sentenceIndex: number): void {
    if (this.disposed || this.sentences.length === 0) return;
    this.generation += 1;
    this.stopTick();
    this.audio.pause();
    this.currentIndex = Math.max(0, Math.min(this.sentences.length - 1, sentenceIndex));
    this.status = "playing";
    this.callbacks.onStatusChange?.("playing");
    void this.loadAndPlay(this.generation);
  }

  pause(): void {
    if (this.disposed || this.status !== "playing") return;
    this.stopTick();
    this.audio.pause();
    this.status = "paused";
    this.callbacks.onStatusChange?.("paused");
  }

  resume(): void {
    if (this.disposed || this.status !== "paused") return;
    this.status = "playing";
    this.callbacks.onStatusChange?.("playing");
    this.audio.playbackRate = this.rate;
    void this.audio
      .play()
      .then(() => {
        if (this.status === "playing") {
          this.startTick(this.generation);
        }
      })
      .catch((err) => {
        this.callbacks.onCloudFailed?.(this.currentIndex, String(err));
      });
  }

  stop(): void {
    if (this.disposed) return;
    this.generation += 1;
    this.stopTick();
    this.audio.pause();
    this.audio.currentTime = 0;
    this.currentIndex = 0;
    this.status = "idle";
    this.callbacks.onWordChange?.(null);
    this.callbacks.onStatusChange?.("idle");
  }

  setRate(rate: number): void {
    this.rate = Math.max(0.5, Math.min(2.0, rate));
    this.audio.playbackRate = this.rate;
  }

  dispose(): void {
    this.stop();
    this.disposed = true;
    for (const url of this.activeObjectUrls) {
      if (url.startsWith("blob:")) {
        URL.revokeObjectURL(url);
      }
    }
    this.activeObjectUrls = [];
  }

  private async loadAndPlay(gen: number): Promise<void> {
    const sentence = this.sentences[this.currentIndex];
    if (!sentence) {
      this.status = "idle";
      this.callbacks.onWordChange?.(null);
      this.callbacks.onStatusChange?.("idle");
      this.callbacks.onComplete?.();
      return;
    }

    this.callbacks.onSentenceChange?.(this.currentIndex);
    const voice = sentence.lang === "ar" ? this.voiceAr : this.voiceEn;

    try {
      const payload = await this.fetchSentence(sentence, voice);
      if (this.disposed || gen !== this.generation || this.status !== "playing") {
        if (payload.audioUrl.startsWith("blob:")) URL.revokeObjectURL(payload.audioUrl);
        return;
      }

      this.activeObjectUrls.push(payload.audioUrl);
      this.currentTimings = payload.timings;
      this.audio.src = payload.audioUrl;
      this.audio.currentTime = 0;
      this.audio.playbackRate = this.rate;

      this.audio.onended = () => {
        if (this.disposed || gen !== this.generation || this.status !== "playing") return;
        this.stopTick();
        this.currentIndex += 1;
        if (this.currentIndex >= this.sentences.length) {
          this.status = "idle";
          this.currentIndex = 0;
          this.callbacks.onWordChange?.(null);
          this.callbacks.onStatusChange?.("idle");
          this.callbacks.onComplete?.();
          return;
        }
        void this.loadAndPlay(gen);
      };

      this.audio.onerror = () => {
        if (this.disposed || gen !== this.generation) return;
        this.stopTick();
        this.status = "idle";
        this.callbacks.onCloudFailed?.(this.currentIndex, "Audio playback failed");
      };

      await this.audio.play();
      if (gen === this.generation && this.status === "playing") {
        this.callbacks.onWordChange?.(sentence.words[0] ?? null);
        this.startTick(gen);
      }
    } catch (err) {
      if (this.disposed || gen !== this.generation) return;
      this.stopTick();
      this.status = "idle";
      this.callbacks.onCloudFailed?.(this.currentIndex, String(err));
    }
  }

  private startTick(gen: number): void {
    this.stopTick();
    const step = () => {
      if (this.disposed || gen !== this.generation || this.status !== "playing") return;
      const sentence = this.sentences[this.currentIndex];
      if (sentence) {
        const elapsedMs = this.audio.currentTime * 1000;
        const timing = timingAtMs(this.currentTimings, elapsedMs);
        if (timing) {
          const word = wordAtOffset(sentence.words, timing.text_offset);
          if (word) this.callbacks.onWordChange?.(word);
        }
      }
      this.tickHandle = this.scheduleTick(step);
    };
    this.tickHandle = this.scheduleTick(step);
  }

  private stopTick(): void {
    if (this.tickHandle !== null) {
      this.cancelTick(this.tickHandle);
      this.tickHandle = null;
    }
  }
}
