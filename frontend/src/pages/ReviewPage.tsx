import { useState } from "react";
import { useReadingSettings } from "../hooks/useReadingSettings";
import { getMessages } from "../i18n";
import type { CurrentDocument } from "../lib/currentText";
import { detectLanguage } from "../lib/language";

interface ReviewPageProps {
  doc: CurrentDocument | null;
  onConfirm: (updated: CurrentDocument) => void;
  onBack: () => void;
}

export function ReviewPage({ doc, onConfirm, onBack }: ReviewPageProps) {
  const { settings } = useReadingSettings();
  const m = getMessages(settings.uiLang);
  const [title, setTitle] = useState(doc?.title ?? "");
  const [text, setText] = useState(doc?.text ?? "");

  if (!doc) {
    return (
      <section className="panel">
        <h1>{m.reader.noTextTitle}</h1>
        <p>{m.reader.noTextBody}</p>
        <button type="button" className="btn btn-primary" onClick={onBack}>
          {m.reader.goHome}
        </button>
      </section>
    );
  }

  const detected = detectLanguage(text);
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <section className="panel page-stack">
      <div>
        <h1>{m.review.title}</h1>
        <p className="subtitle">{m.review.subtitle}</p>
      </div>

      <div className="meta-row">
        <span className="badge">
          {m.review.detectedLang}: {detected.toUpperCase()}
        </span>
        <span className="badge">
          {m.review.wordCount}: {wordCount}
        </span>
      </div>

      <label className="field">
        <span>{m.home.titleLabel}</span>
        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>

      <label className="field">
        <span>{m.home.textLabel}</span>
        <textarea
          rows={10}
          value={text}
          onChange={(e) => setText(e.target.value)}
          dir="auto"
        />
      </label>

      <div className="button-row">
        <button
          type="button"
          className="btn btn-primary"
          disabled={!text.trim()}
          onClick={() =>
            onConfirm({
              ...doc,
              title: title.trim() || doc.title,
              text: text.trim(),
            })
          }
        >
          {m.review.startReading}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          {m.review.backHome}
        </button>
      </div>
    </section>
  );
}
