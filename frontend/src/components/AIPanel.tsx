import { useState } from "react";
import type { Messages } from "../i18n/en";
import { api, type SimplifyResponse, type SummarizeResponse } from "../lib/api";

interface AIPanelProps {
  messages: Messages;
  uiLang: "en" | "ar";
  loading: boolean;
  simplifyResult: SimplifyResponse | null;
  summarizeResult: SummarizeResponse | null;
  cloudAiConsent: boolean;
  onToggleConsent: (next: boolean) => void;
  onClose: () => void;
}

export function AIPanel({
  messages,
  uiLang,
  loading,
  simplifyResult,
  summarizeResult,
  cloudAiConsent,
  onToggleConsent,
  onClose,
}: AIPanelProps) {
  const [feedbackSent, setFeedbackSent] = useState<"up" | "down" | null>(null);

  const activeFeature = simplifyResult ? "simplify" : "summarize";
  const activeSource = simplifyResult?.source ?? summarizeResult?.source ?? "local";
  const warning = simplifyResult?.safety_warning ?? summarizeResult?.safety_warning ?? null;

  const sendFeedback = (rating: "up" | "down") => {
    setFeedbackSent(rating);
    void api.feedback({ feature: activeFeature, rating, source: activeSource }).catch(() => {});
  };

  return (
    <section className="panel ai-panel" aria-label={messages.aiPanel.title}>
      <div className="panel-header">
        <h2>{messages.aiPanel.title}</h2>
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          {messages.aiPanel.close}
        </button>
      </div>

      <label className="checkbox-row">
        <input
          type="checkbox"
          checked={cloudAiConsent}
          onChange={(e) => onToggleConsent(e.target.checked)}
        />
        <span>{messages.aiPanel.cloudConsentLabel}</span>
      </label>

      {warning && (
        <div className="warning-banner" role="alert">
          {uiLang === "ar" ? warning.message_ar : warning.message_en}
        </div>
      )}

      {loading && <p className="muted-note">{messages.aiPanel.loading}</p>}

      {simplifyResult && !loading && (
        <div className="ai-result">
          <p className="ai-label">
            {uiLang === "ar" ? simplifyResult.label_ar : simplifyResult.label_en}
          </p>
          <div className="side-by-side" dir={simplifyResult.lang === "ar" ? "rtl" : "ltr"}>
            <div className="compare-box">
              <h3>{messages.aiPanel.original}</h3>
              <p>{simplifyResult.original}</p>
            </div>
            <div className="compare-box">
              <h3>{messages.aiPanel.simplified}</h3>
              <p style={{ whiteSpace: "pre-line" }}>{simplifyResult.simplified}</p>
            </div>
          </div>
        </div>
      )}

      {summarizeResult && !loading && (
        <div className="ai-result" dir={summarizeResult.lang === "ar" ? "rtl" : "ltr"}>
          <p className="ai-label">
            {uiLang === "ar" ? summarizeResult.label_ar : summarizeResult.label_en}
          </p>
          <h3>{messages.aiPanel.summaryTitle}</h3>
          <ul className="summary-list">
            {summarizeResult.bullets.map((bullet, idx) => (
              <li key={idx}>{bullet}</li>
            ))}
          </ul>
        </div>
      )}

      {(simplifyResult || summarizeResult) && !loading && (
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
      )}
    </section>
  );
}
