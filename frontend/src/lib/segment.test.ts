import { describe, expect, it } from "vitest";
import { segmentText, wordAtOffset } from "./segment";

describe("segmentText", () => {
  it("preserves exact UTF-16 offsets across paragraphs, sentences, and words", () => {
    const text = "First sentence here. Second sentence!\n\nتصنع النباتات غذاءها.";
    const segmented = segmentText(text, "en");

    expect(segmented.paragraphs).toHaveLength(2);
    expect(segmented.sentences).toHaveLength(3);
    expect(segmented.sentences[2].lang).toBe("ar");

    for (const word of segmented.words) {
      expect(text.slice(word.start, word.end)).toBe(word.text);
    }
  });

  it("finds words by character offset with binary search", () => {
    const text = "Plants make food.";
    const { sentences } = segmentText(text, "en");
    const sentence = sentences[0];

    expect(wordAtOffset(sentence.words, 0)?.text).toBe("Plants");
    expect(wordAtOffset(sentence.words, 8)?.text).toBe("make");
    expect(wordAtOffset(sentence.words, 13)?.text).toBe("food");
    expect(wordAtOffset(sentence.words, -1)).toBeNull();
  });
});
