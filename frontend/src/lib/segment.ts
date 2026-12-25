import { detectLanguage, type DetectedLanguage } from "./language";

export interface WordToken {
  id: number;
  text: string;
  start: number;
  end: number;
  /** Start offset relative to the containing sentence string. */
  sentenceStart: number;
  sentenceEnd: number;
}

export interface SentenceSegment {
  id: number;
  paragraphIndex: number;
  text: string;
  start: number;
  end: number;
  lang: "ar" | "en";
  words: WordToken[];
}

export interface ParagraphSegment {
  index: number;
  sentences: SentenceSegment[];
}

export interface SegmentedText {
  paragraphs: ParagraphSegment[];
  sentences: SentenceSegment[];
  words: WordToken[];
}

function getSentenceParts(paragraph: string, baseOffset: number): Array<{ text: string; start: number; end: number }> {
  const SegmenterCtor = (Intl as unknown as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  if (typeof SegmenterCtor === "function") {
    const segmenter = new SegmenterCtor("und", { granularity: "sentence" });
    const parts: Array<{ text: string; start: number; end: number }> = [];
    for (const seg of segmenter.segment(paragraph)) {
      const trimmed = seg.segment.trim();
      if (!trimmed) continue;
      const leading = seg.segment.indexOf(trimmed);
      const start = baseOffset + seg.index + Math.max(0, leading);
      parts.push({
        text: trimmed,
        start,
        end: start + trimmed.length,
      });
    }
    if (parts.length > 0) return parts;
  }

  // Fallback regex sentence splitter
  const parts: Array<{ text: string; start: number; end: number }> = [];
  const regex = /[^.!?؟\n]+[.!?؟]*/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(paragraph)) !== null) {
    const trimmed = match[0].trim();
    if (!trimmed) continue;
    const leading = match[0].indexOf(trimmed);
    const start = baseOffset + match.index + Math.max(0, leading);
    parts.push({ text: trimmed, start, end: start + trimmed.length });
  }
  return parts;
}

function extractWords(sentenceText: string, sentenceStartOffset: number, startWordId: number): WordToken[] {
  const SegmenterCtor = (Intl as unknown as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  const words: WordToken[] = [];
  let nextId = startWordId;

  if (typeof SegmenterCtor === "function") {
    const segmenter = new SegmenterCtor("und", { granularity: "word" });
    for (const seg of segmenter.segment(sentenceText)) {
      if (!seg.isWordLike) continue;
      words.push({
        id: nextId++,
        text: seg.segment,
        start: sentenceStartOffset + seg.index,
        end: sentenceStartOffset + seg.index + seg.segment.length,
        sentenceStart: seg.index,
        sentenceEnd: seg.index + seg.segment.length,
      });
    }
    return words;
  }

  const regex = /[\p{L}\p{N}'’-]+/gu;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(sentenceText)) !== null) {
    words.push({
      id: nextId++,
      text: match[0],
      start: sentenceStartOffset + match.index,
      end: sentenceStartOffset + match.index + match[0].length,
      sentenceStart: match.index,
      sentenceEnd: match.index + match[0].length,
    });
  }
  return words;
}

function resolveSentenceLang(sentenceText: string, fallbackLang: DetectedLanguage): "ar" | "en" {
  const detected = detectLanguage(sentenceText);
  if (detected === "ar" || detected === "en") return detected;
  return fallbackLang === "ar" ? "ar" : "en";
}

/** Segment text into paragraphs -> sentences -> words with exact UTF-16 offsets. */
export function segmentText(rawText: string, fallbackLang: DetectedLanguage = "en"): SegmentedText {
  const paragraphs: ParagraphSegment[] = [];
  const sentences: SentenceSegment[] = [];
  const allWords: WordToken[] = [];

  if (!rawText.trim()) {
    return { paragraphs, sentences, words: allWords };
  }

  let cursor = 0;
  let paragraphIndex = 0;
  let nextSentenceId = 0;
  let nextWordId = 0;

  const lines = rawText.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineStart = cursor;
    cursor += line.length + 1; // +1 for \n (approximate for multi-line; exact offsets use indexOf below)
    const exactStart = rawText.indexOf(line, Math.max(0, lineStart - 1));
    const baseOffset = exactStart >= 0 ? exactStart : lineStart;

    if (!line.trim()) continue;

    const sentParts = getSentenceParts(line, baseOffset);
    const paraSentences: SentenceSegment[] = [];

    for (const part of sentParts) {
      const words = extractWords(part.text, part.start, nextWordId);
      nextWordId += words.length;

      const sentence: SentenceSegment = {
        id: nextSentenceId++,
        paragraphIndex,
        text: part.text,
        start: part.start,
        end: part.end,
        lang: resolveSentenceLang(part.text, fallbackLang),
        words,
      };
      paraSentences.push(sentence);
      sentences.push(sentence);
      allWords.push(...words);
    }

    if (paraSentences.length > 0) {
      paragraphs.push({ index: paragraphIndex++, sentences: paraSentences });
    }
  }

  return { paragraphs, sentences, words: allWords };
}

/** Binary search for the word containing `charIndex` relative to the sentence. */
export function wordAtOffset(words: WordToken[], charIndex: number): WordToken | null {
  if (words.length === 0 || charIndex < 0) return null;

  let lo = 0;
  let hi = words.length - 1;
  let candidate: WordToken | null = null;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const word = words[mid];
    if (charIndex >= word.sentenceStart && charIndex < word.sentenceEnd) {
      return word;
    }
    if (word.sentenceStart <= charIndex) {
      candidate = word;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  if (candidate && charIndex - candidate.sentenceEnd <= 1) {
    return candidate;
  }
  return null;
}
