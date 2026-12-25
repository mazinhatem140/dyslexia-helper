export type DetectedLanguage = "ar" | "en" | "mixed" | "unknown";
export type TextDirection = "rtl" | "ltr";

const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
const LATIN_CHAR_RE = /[A-Za-z]/;
const WORD_RE = /[^\s.,!?;:،؛؟()[\]{}"'«»\-–—/\\0-9\u0660-\u0669]+/g;

/** Detect language by counting Arabic-script vs Latin-script words (not letters). */
export function detectLanguage(text: string): DetectedLanguage {
  const words = text.match(WORD_RE) ?? [];
  let arWords = 0;
  let enWords = 0;

  for (const word of words) {
    const hasAr = ARABIC_CHAR_RE.test(word);
    const hasLat = LATIN_CHAR_RE.test(word);
    if (hasAr && !hasLat) arWords += 1;
    else if (hasLat && !hasAr) enWords += 1;
  }

  const total = arWords + enWords;
  if (total === 0) return "unknown";
  if (arWords > 0 && enWords > 0) {
    const ratio = arWords / total;
    if (ratio >= 0.25 && ratio <= 0.75) return "mixed";
  }
  return arWords >= enWords ? "ar" : "en";
}

export function resolveDirection(lang: DetectedLanguage | "auto", text: string): TextDirection {
  const effective = lang === "auto" ? detectLanguage(text) : lang;
  return effective === "ar" ? "rtl" : "ltr";
}

export function primaryVoiceLang(lang: DetectedLanguage, uiLang: "en" | "ar"): "ar" | "en" {
  if (lang === "ar") return "ar";
  if (lang === "en") return "en";
  return uiLang;
}
