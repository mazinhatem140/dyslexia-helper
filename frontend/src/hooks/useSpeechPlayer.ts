import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import type { SentenceSegment, WordToken } from "../lib/segment";
import type { ReadingSettings } from "../lib/settings";
import { CloudSpeechPlayer } from "../lib/speech/cloudPlayer";
import type { PlaybackStatus, SpeechPlayer } from "../lib/speech/types";
import { VisualPacingPlayer } from "../lib/speech/visualPlayer";
import { WebSpeechPlayer } from "../lib/speech/webSpeechPlayer";

export type SpeechEngineMode = "device" | "cloud" | "visual";

export interface UseSpeechPlayerResult {
  status: PlaybackStatus;
  activeSentenceIndex: number;
  activeWord: WordToken | null;
  effectiveHighlightMode: "word" | "sentence" | "off";
  notice: string | null;
  engineType: SpeechEngineMode;
  deviceFailedAtSentence: number | null;
  playFrom: (sentenceIndex: number) => void;
  togglePlayPause: () => void;
  stop: () => void;
  previous: () => void;
  next: () => void;
  switchToVisualPacing: (sentenceIndex?: number) => void;
  switchToCloudAndPlay: (sentenceIndex?: number) => void;
  clearDevicePrompt: () => void;
  speakSingleWord: (wordText: string, lang: "ar" | "en") => void;
  clearNotice: () => void;
}

export function useSpeechPlayer(
  sentences: SentenceSegment[],
  settings: ReadingSettings,
  options?: {
    initialSentenceIndex?: number;
    onSentencePosition?: (index: number) => void;
    onDocumentComplete?: () => void;
    onFallbackNotice?: () => string;
    onWordTimingFallbackNotice?: () => string;
  }
): UseSpeechPlayerResult {
  const [status, setStatus] = useState<PlaybackStatus>("idle");
  const [activeSentenceIndex, setActiveSentenceIndex] = useState<number>(
    options?.initialSentenceIndex ?? 0
  );
  const [activeWord, setActiveWord] = useState<WordToken | null>(null);
  const [wordTimingSupported, setWordTimingSupported] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [deviceFailedAtSentence, setDeviceFailedAtSentence] = useState<number | null>(null);
  const [engineMode, setEngineMode] = useState<SpeechEngineMode>(() =>
    settings.preferCloudVoice && settings.cloudVoiceConsent ? "cloud" : "device"
  );

  const playerRef = useRef<SpeechPlayer | null>(null);
  const statusRef = useRef<PlaybackStatus>("idle");
  const activeSentenceRef = useRef<number>(activeSentenceIndex);
  const pendingPlayIndexRef = useRef<number | null>(null);
  const wordAudioRef = useRef<HTMLAudioElement | null>(null);

  const callbacksRef = useRef(options);
  callbacksRef.current = options;

  const cloudConsentRef = useRef(settings.cloudVoiceConsent);
  cloudConsentRef.current = settings.cloudVoiceConsent;

  useEffect(() => {
    if (settings.preferCloudVoice && settings.cloudVoiceConsent) {
      setEngineMode("cloud");
      setDeviceFailedAtSentence(null);
    } else if (!settings.preferCloudVoice && engineMode === "cloud") {
      setEngineMode("device");
    }
  }, [settings.preferCloudVoice, settings.cloudVoiceConsent]);

  const buildPlayer = useCallback(
    (mode: SpeechEngineMode): SpeechPlayer => {
      const callbacks = {
        onStatusChange: (nextStatus: PlaybackStatus) => {
          statusRef.current = nextStatus;
          setStatus(nextStatus);
        },
        onSentenceChange: (idx: number) => {
          activeSentenceRef.current = idx;
          setActiveSentenceIndex(idx);
          callbacksRef.current?.onSentencePosition?.(idx);
        },
        onWordChange: (word: WordToken | null) => {
          setActiveWord(word);
        },
        onWordTimingFallback: () => {
          setWordTimingSupported(false);
          setNotice(
            callbacksRef.current?.onWordTimingFallbackNotice?.() ??
              "This voice does not report word timing; highlighting by sentence."
          );
        },
        onDeviceFailed: (failedIndex: number) => {
          if (cloudConsentRef.current) {
            pendingPlayIndexRef.current = failedIndex;
            setEngineMode("cloud");
            return;
          }
          setDeviceFailedAtSentence(failedIndex);
        },
        onCloudFailed: (failedIndex: number) => {
          setNotice(
            callbacksRef.current?.onFallbackNotice?.() ??
              "Online voice unavailable — continuing with visual reading pacing."
          );
          pendingPlayIndexRef.current = failedIndex;
          setEngineMode("visual");
        },
        onComplete: () => {
          callbacksRef.current?.onDocumentComplete?.();
        },
      };

      if (mode === "cloud") {
        return new CloudSpeechPlayer(sentences, callbacks, {
          rate: settings.speechRate,
          voiceEn: settings.selectedVoiceEn,
          voiceAr: settings.selectedVoiceAr,
        });
      }
      if (mode === "visual") {
        return new VisualPacingPlayer(sentences, callbacks, settings.speechRate);
      }
      return new WebSpeechPlayer(sentences, callbacks, {
        rate: settings.speechRate,
      });
    },
    [sentences, settings.selectedVoiceAr, settings.selectedVoiceEn]
  );

  useEffect(() => {
    playerRef.current?.dispose();
    const nextPlayer = buildPlayer(engineMode);
    playerRef.current = nextPlayer;

    if (pendingPlayIndexRef.current !== null) {
      const idx = pendingPlayIndexRef.current;
      pendingPlayIndexRef.current = null;
      nextPlayer.playFrom(idx);
    }

    return () => {
      nextPlayer.dispose();
      if (playerRef.current === nextPlayer) {
        playerRef.current = null;
      }
    };
  }, [buildPlayer, engineMode]);

  useEffect(() => {
    playerRef.current?.setRate(settings.speechRate);
  }, [settings.speechRate]);

  const playFrom = useCallback(
    (sentenceIndex: number) => {
      const clamped = Math.max(0, Math.min(Math.max(0, sentences.length - 1), sentenceIndex));
      activeSentenceRef.current = clamped;
      setActiveSentenceIndex(clamped);
      setDeviceFailedAtSentence(null);
      playerRef.current?.playFrom(clamped);
    },
    [sentences.length]
  );

  const togglePlayPause = useCallback(() => {
    if (statusRef.current === "playing") {
      playerRef.current?.pause();
    } else if (statusRef.current === "paused") {
      playerRef.current?.resume();
    } else {
      playFrom(activeSentenceRef.current);
    }
  }, [playFrom]);

  const stop = useCallback(() => {
    playerRef.current?.stop();
  }, []);

  const previous = useCallback(() => {
    playFrom(Math.max(0, activeSentenceRef.current - 1));
  }, [playFrom]);

  const next = useCallback(() => {
    playFrom(Math.min(Math.max(0, sentences.length - 1), activeSentenceRef.current + 1));
  }, [playFrom, sentences.length]);

  const switchToVisualPacing = useCallback(
    (sentenceIndex?: number) => {
      const target = sentenceIndex ?? deviceFailedAtSentence ?? activeSentenceRef.current;
      setDeviceFailedAtSentence(null);
      pendingPlayIndexRef.current = target;
      setEngineMode("visual");
    },
    [deviceFailedAtSentence]
  );

  const switchToCloudAndPlay = useCallback(
    (sentenceIndex?: number) => {
      const target = sentenceIndex ?? deviceFailedAtSentence ?? activeSentenceRef.current;
      setDeviceFailedAtSentence(null);
      pendingPlayIndexRef.current = target;
      if (engineMode === "cloud") {
        pendingPlayIndexRef.current = null;
        playerRef.current?.playFrom(target);
      } else {
        setEngineMode("cloud");
      }
    },
    [deviceFailedAtSentence, engineMode]
  );

  const speakSingleWord = useCallback(
    (wordText: string, lang: "ar" | "en") => {
      if (engineMode === "cloud" || settings.cloudVoiceConsent) {
        const voice = lang === "ar" ? settings.selectedVoiceAr : settings.selectedVoiceEn;
        void api
          .synthesize({ text: wordText, lang, voice })
          .then((res) => {
            const binary = atob(res.audio_base64);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
            const url = URL.createObjectURL(new Blob([bytes], { type: res.content_type }));
            wordAudioRef.current?.pause();
            const audio = new Audio(url);
            audio.playbackRate = Math.min(1.0, settings.speechRate);
            audio.onended = () => URL.revokeObjectURL(url);
            wordAudioRef.current = audio;
            void audio.play().catch(() => {});
          })
          .catch(() => {});
        return;
      }

      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(wordText);
      u.lang = lang === "ar" ? "ar-EG" : "en-US";
      u.rate = Math.min(1.0, settings.speechRate);
      window.speechSynthesis.speak(u);
    },
    [
      engineMode,
      settings.cloudVoiceConsent,
      settings.selectedVoiceAr,
      settings.selectedVoiceEn,
      settings.speechRate,
    ]
  );

  const effectiveHighlightMode =
    settings.highlightMode === "word" && !wordTimingSupported
      ? "sentence"
      : settings.highlightMode;

  return {
    status,
    activeSentenceIndex,
    activeWord,
    effectiveHighlightMode,
    notice,
    engineType: engineMode,
    deviceFailedAtSentence,
    playFrom,
    togglePlayPause,
    stop,
    previous,
    next,
    switchToVisualPacing,
    switchToCloudAndPlay,
    clearDevicePrompt: () => setDeviceFailedAtSentence(null),
    speakSingleWord,
    clearNotice: () => setNotice(null),
  };
}
