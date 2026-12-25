import { describe, expect, it, vi } from "vitest";
import { segmentText } from "../segment";
import {
  WebSpeechPlayer,
  type SpeechEngineLike,
  type SpeechUtteranceLike,
} from "./webSpeechPlayer";

function createFakeEngine() {
  const spoken: SpeechUtteranceLike[] = [];
  let cancelCount = 0;
  const engine: SpeechEngineLike = {
    speak: (u) => spoken.push(u),
    cancel: () => {
      cancelCount += 1;
    },
    getVoices: () => [
      { lang: "en-US", name: "Fake English" },
      { lang: "ar-EG", name: "Fake Arabic" },
    ],
  };
  return { engine, spoken, getCancelCount: () => cancelCount };
}

describe("WebSpeechPlayer", () => {
  it("tracks word boundaries, advances sentences, and ignores late events from cancelled speech", () => {
    const { sentences } = segmentText("Plants make food. Sun shines bright.", "en");
    const { engine, spoken } = createFakeEngine();
    const highlightedWords: string[] = [];
    const sentenceChanges: number[] = [];
    const onComplete = vi.fn();

    const player = new WebSpeechPlayer(
      sentences,
      {
        onWordChange: (w) => {
          if (w) highlightedWords.push(w.text);
        },
        onSentenceChange: (i) => sentenceChanges.push(i),
        onComplete,
      },
      {
        engine,
        utteranceFactory: (text) => ({ text, lang: "en-US", rate: 1 }),
      }
    );

    player.playFrom(0);
    expect(spoken).toHaveLength(1);
    const firstUtterance = spoken[0];

    // Word boundary on "make"
    firstUtterance.onboundary?.({ charIndex: 7, name: "word" });
    expect(highlightedWords).toContain("make");

    // Pause cancels and ignores late onend from old utterance
    player.pause();
    firstUtterance.onend?.();
    expect(spoken).toHaveLength(1);

    // Resume replays sentence 0, then finishes to sentence 1
    player.resume();
    expect(spoken).toHaveLength(2);
    spoken[1].onboundary?.({ charIndex: 0, name: "word" });
    spoken[1].onend?.();

    expect(sentenceChanges).toEqual([0, 0, 1]);
    expect(spoken).toHaveLength(3);
    spoken[2].onboundary?.({ charIndex: 0, name: "word" });
    spoken[2].onend?.();
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("notifies fallback when voice omits word boundaries", () => {
    const { sentences } = segmentText("Plants make food.", "en");
    const { engine, spoken } = createFakeEngine();
    const onWordTimingFallback = vi.fn();

    const player = new WebSpeechPlayer(
      sentences,
      { onWordTimingFallback },
      {
        engine,
        utteranceFactory: (text) => ({ text, lang: "en-US", rate: 1 }),
      }
    );

    player.playFrom(0);
    spoken[0].onend?.();
    expect(onWordTimingFallback).toHaveBeenCalledTimes(1);
  });

  it("reports device failure when speech error fires", () => {
    const { sentences } = segmentText("Plants make food.", "en");
    const { engine, spoken } = createFakeEngine();
    const onDeviceFailed = vi.fn();

    const player = new WebSpeechPlayer(
      sentences,
      { onDeviceFailed },
      {
        engine,
        utteranceFactory: (text) => ({ text, lang: "en-US", rate: 1 }),
      }
    );

    player.playFrom(0);
    spoken[0].onerror?.({ error: "synthesis-unavailable" });
    expect(onDeviceFailed).toHaveBeenCalledWith(0, "synthesis-unavailable");
  });

  it("reports device failure when long sentence finishes instantaneously with no boundaries", () => {
    const { sentences } = segmentText("Plants make food using sunlight.", "en");
    const { engine, spoken } = createFakeEngine();
    const onDeviceFailed = vi.fn();

    const player = new WebSpeechPlayer(
      sentences,
      { onDeviceFailed },
      {
        engine,
        utteranceFactory: (text) => ({ text, lang: "en-US", rate: 1 }),
        minSpeechDurationMs: 120,
      }
    );

    player.playFrom(0);
    spoken[0].onend?.();
    expect(onDeviceFailed).toHaveBeenCalledWith(
      0,
      "Device voice completed instantaneously without speaking."
    );
  });
});
