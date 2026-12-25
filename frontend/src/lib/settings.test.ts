import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  effectiveLetterSpacing,
  sanitizeSettings,
} from "./settings";

describe("settings", () => {
  it("clamps invalid values and rejects unknown themes or fonts", () => {
    const clean = sanitizeSettings({
      fontSize: 999,
      lineSpacing: 0.2,
      wordSpacing: -10,
      letterSpacing: 100,
      lineWidth: 200,
      theme: "neon-green",
      font: "comic-sans",
      highlightMode: "blink",
      speechRate: 9.0,
      uiLang: "fr",
    });

    expect(clean.fontSize).toBe(32);
    expect(clean.lineSpacing).toBe(1.3);
    expect(clean.wordSpacing).toBe(0);
    expect(clean.letterSpacing).toBe(6);
    expect(clean.lineWidth).toBe(80);
    expect(clean.theme).toBe(DEFAULT_SETTINGS.theme);
    expect(clean.font).toBe(DEFAULT_SETTINGS.font);
    expect(clean.highlightMode).toBe(DEFAULT_SETTINGS.highlightMode);
    expect(clean.speechRate).toBe(2.0);
    expect(clean.uiLang).toBe("en");
  });

  it("forces letter spacing to 0 for Arabic text", () => {
    const settings = sanitizeSettings({ letterSpacing: 4 });
    expect(effectiveLetterSpacing(settings, "ar")).toBe(0);
    expect(effectiveLetterSpacing(settings, "en")).toBe(4);
  });
});
