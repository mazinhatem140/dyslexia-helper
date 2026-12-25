import { memo, useEffect, useRef } from "react";
import type { ParagraphSegment, SentenceSegment, WordToken } from "../lib/segment";

interface SentenceRowProps {
  sentence: SentenceSegment;
  isActiveSentence: boolean;
  activeWordId: number | null;
  highlightMode: "word" | "sentence" | "off";
  lineFocus: boolean;
  autoScrollEnabled: boolean;
  onWordClick: (word: WordToken, sentence: SentenceSegment) => void;
}

const SentenceRow = memo(function SentenceRow({
  sentence,
  isActiveSentence,
  activeWordId,
  highlightMode,
  lineFocus,
  autoScrollEnabled,
  onWordClick,
}: SentenceRowProps) {
  const sentenceRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (
      autoScrollEnabled &&
      isActiveSentence &&
      sentenceRef.current &&
      typeof sentenceRef.current.scrollIntoView === "function"
    ) {
      sentenceRef.current.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [autoScrollEnabled, isActiveSentence]);

  const sentenceClass = [
    "reader-sentence",
    isActiveSentence && highlightMode === "sentence" ? "is-active-sentence" : "",
    lineFocus && !isActiveSentence ? "is-dimmed" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span
      ref={sentenceRef}
      className={sentenceClass}
      dir={sentence.lang === "ar" ? "rtl" : "ltr"}
    >
      {sentence.words.length === 0
        ? sentence.text
        : renderSentenceTokens(sentence, isActiveSentence ? activeWordId : null, highlightMode, onWordClick)}
      {" "}
    </span>
  );
});

function renderSentenceTokens(
  sentence: SentenceSegment,
  activeWordId: number | null,
  highlightMode: "word" | "sentence" | "off",
  onWordClick: (word: WordToken, sentence: SentenceSegment) => void
) {
  const nodes: React.ReactNode[] = [];
  let cursor = 0;

  for (const word of sentence.words) {
    if (word.sentenceStart > cursor) {
      nodes.push(sentence.text.slice(cursor, word.sentenceStart));
    }
    const isCurrent = highlightMode === "word" && word.id === activeWordId;
    nodes.push(
      <button
        key={word.id}
        type="button"
        className={`reader-word${isCurrent ? " is-active-word" : ""}`}
        aria-current={isCurrent ? "true" : undefined}
        onClick={() => onWordClick(word, sentence)}
      >
        {word.text}
      </button>
    );
    cursor = word.sentenceEnd;
  }

  if (cursor < sentence.text.length) {
    nodes.push(sentence.text.slice(cursor));
  }
  return nodes;
}

interface TextViewProps {
  paragraphs: ParagraphSegment[];
  direction: "rtl" | "ltr";
  activeSentenceIndex: number;
  activeWord: WordToken | null;
  highlightMode: "word" | "sentence" | "off";
  lineFocus: boolean;
  autoScrollEnabled: boolean;
  onWordClick: (word: WordToken, sentence: SentenceSegment) => void;
}

export function TextView({
  paragraphs,
  direction,
  activeSentenceIndex,
  activeWord,
  highlightMode,
  lineFocus,
  autoScrollEnabled,
  onWordClick,
}: TextViewProps) {
  return (
    <article className="reader-surface" dir={direction}>
      {paragraphs.map((para) => (
        <p key={para.index} className="reader-paragraph">
          {para.sentences.map((sentence) => (
            <SentenceRow
              key={sentence.id}
              sentence={sentence}
              isActiveSentence={sentence.id === activeSentenceIndex}
              activeWordId={sentence.id === activeSentenceIndex ? activeWord?.id ?? null : null}
              highlightMode={highlightMode}
              lineFocus={lineFocus}
              autoScrollEnabled={autoScrollEnabled}
              onWordClick={onWordClick}
            />
          ))}
        </p>
      ))}
    </article>
  );
}
