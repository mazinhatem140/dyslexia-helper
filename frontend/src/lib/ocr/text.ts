/**
 * Normalize OCR and PDF-extracted text:
 * - unify newlines
 * - rejoin English words hyphenated across line breaks
 * - collapse noisy single line breaks inside paragraphs while preserving paragraph breaks
 */
export function cleanExtractedText(raw: string): string {
  const normalized = raw.replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ");
  const unhyphenated = normalized.replace(/([A-Za-z])-\n([A-Za-z])/g, "$1$2");

  const paragraphs = unhyphenated
    .split(/\n{2,}/)
    .map((para) =>
      para
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .join(" ")
    )
    .filter(Boolean);

  return paragraphs.join("\n\n");
}
