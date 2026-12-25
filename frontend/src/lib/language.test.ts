import { describe, expect, it } from "vitest";
import { detectLanguage, resolveDirection } from "./language";

describe("detectLanguage", () => {
  it("counts words rather than letters for mixed Arabic-dominant sentences", () => {
    expect(detectLanguage("درسنا photosynthesis اليوم في الفصل")).toBe("ar");
  });

  it("identifies English, Arabic, mixed, and unknown text", () => {
    expect(detectLanguage("Plants make food using sunlight.")).toBe("en");
    expect(detectLanguage("تصنع النباتات غذاءها بنفسها.")).toBe("ar");
    expect(detectLanguage("Hello world مرحبا عالم")).toBe("mixed");
    expect(detectLanguage("1234 !@#")).toBe("unknown");
  });

  it("resolves text direction from override or detected language", () => {
    expect(resolveDirection("auto", "تصنع النباتات غذاءها")).toBe("rtl");
    expect(resolveDirection("en", "تصنع النباتات غذاءها")).toBe("ltr");
    expect(resolveDirection("ar", "Hello")).toBe("rtl");
  });
});
