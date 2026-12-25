import { describe, expect, it } from "vitest";
import { cleanExtractedText } from "./text";

describe("cleanExtractedText", () => {
  it("rejoins hyphenated words and collapses soft line breaks while keeping paragraphs", () => {
    const raw = "Plants use photo-\nsynthesis to make\nfood.\n\nSecond para-\ngraph here.";
    expect(cleanExtractedText(raw)).toBe(
      "Plants use photosynthesis to make food.\n\nSecond paragraph here."
    );
  });
});
