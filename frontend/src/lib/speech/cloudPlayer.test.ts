import { describe, expect, it, vi } from "vitest";
import { segmentText } from "../segment";
import { CloudSpeechPlayer, type AudioElementLike } from "./cloudPlayer";

function createFakeAudio(): AudioElementLike {
  return {
    src: "",
    currentTime: 0,
    playbackRate: 1,
    play: vi.fn().mockResolvedValue(undefined),
    pause: vi.fn(),
    onended: null,
    onerror: null,
  };
}

describe("CloudSpeechPlayer", () => {
  it("highlights words from timings and changes speed without refetching", async () => {
    const { sentences } = segmentText("Plants make food.", "en");
    const audio = createFakeAudio();
    const words: string[] = [];
    const scheduled: Array<() => void> = [];

    const fetchSentence = vi.fn().mockResolvedValue({
      audioUrl: "https://example.invalid/audio.mp3",
      timings: [
        { text_offset: 0, word_length: 6, audio_offset_ms: 0 },
        { text_offset: 7, word_length: 4, audio_offset_ms: 300 },
        { text_offset: 12, word_length: 4, audio_offset_ms: 600 },
      ],
    });

    const player = new CloudSpeechPlayer(
      sentences,
      {
        onWordChange: (w) => {
          if (w) words.push(w.text);
        },
      },
      {
        fetchSentence,
        audio,
        scheduleTick: (fn) => {
          scheduled.push(fn);
          return scheduled.length;
        },
        cancelTick: () => {},
      }
    );

    player.playFrom(0);
    await vi.waitFor(() => expect(audio.play).toHaveBeenCalledTimes(1));

    audio.currentTime = 0.35;
    scheduled.at(-1)?.();
    expect(words.at(-1)).toBe("make");

    player.setRate(1.5);
    expect(audio.playbackRate).toBe(1.5);
    expect(fetchSentence).toHaveBeenCalledTimes(1);
  });

  it("reports cloud failure so caller can fall back to device voice", async () => {
    const { sentences } = segmentText("Plants make food.", "en");
    const audio = createFakeAudio();
    const onCloudFailed = vi.fn();

    const player = new CloudSpeechPlayer(
      sentences,
      { onCloudFailed },
      {
        fetchSentence: vi.fn().mockRejectedValue(new Error("503 unavailable")),
        audio,
      }
    );

    player.playFrom(0);
    await vi.waitFor(() => expect(onCloudFailed).toHaveBeenCalledWith(0, expect.any(String)));
  });
});
