import { useState } from "react";
import type { Messages } from "../i18n/en";
import { api, type ExplainResponse } from "../lib/api";

interface WordCardProps {
  messages: Messages;
  uiLang: "en" | "ar";
  wordText: string;
  wordLang: "ar" | "en";
  loading: boolean;
  explanation: ExplainResponse | null;
  onListenWord: () => void;
  onJumpHere: () => void;
  onClose: () => void;
}

export function WordCard({
  messages,
  uiLang,
  wordText,
  wordLang,
  loading,
  explanation,
  onListenWord,
  onJumpHere,
  onClose,
}: WordCardProps) {
  const [feedbackSent, setFeedbackSent] = useState<"up" | "down" | null>(null);

  const sendFeedback = (rating: "up" | "down") => {
    setFeedbackSent(rating);
    void api
      .feedback({
        feature: "explain",
        rating,
        source: explanation?.source ?? "local",
      })
      .catch(() => {});
  };

  return (
    <section className="panel word-card" aria-label={messages.wordCard.title}>
      <div className="panel-header">
        <div>
          <span className="badge">{messages.wordCard.title}</span>
          <h3 dir={wordLang === "ar" ? "rtl" : "ltr"}>{wordText}</h3>
        </div>
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          {messages.wordCard.close}
        </button>
      </div>

      <div className="button-row">
        <button type="button" className="btn btn-primary" onClick={onListenWord}>
          <span aria-hidden="true">🔊</span> {messages.wordCard.listenWord}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onJumpHere}>
          <span aria-hidden="true">▶</span> {messages.wordCard.jumpHere}
        </button>
      </div>

      {loading ? (
        <p className="muted-note">{messages.wordCard.loading}</p>
      ) : explanation ? (
        <div className="word-card-body" dir={explanation.lang === "ar" ? "rtl" : "ltr"}>
          <p className="ai-label">
            {uiLang === "ar" ? explanation.label_ar : explanation.label_en}
          </p>
          <p>{explanation.definition}</p>
          {explanation.example && (
            <p className="example-line">
              <strong>{messages.wordCard.example}:</strong> {explanation.example}
            </p>
          )}
          <div className="feedback-row">
            <button
              type="button"
              className={`chip${feedbackSent === "up" ? " is-selected" : ""}`}
              onClick={() => sendFeedback("up")}
            >
              👍 {messages.wordCard.helpful}
            </button>
            <button
              type="button"
              className={`chip${feedbackSent === "down" ? " is-selected" : ""}`}
              onClick={() => sendFeedback("down")}
            >
              👎 {messages.wordCard.notHelpful}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
