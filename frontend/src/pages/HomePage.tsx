import { useState, type ChangeEvent } from "react";
import { useReadingSettings } from "../hooks/useReadingSettings";
import { getMessages } from "../i18n";
import { SAMPLE_TEXTS, type CurrentDocument } from "../lib/currentText";
import type { DetectedLanguage } from "../lib/language";
import { extractTextFromImage, type OcrLanguageOption } from "../lib/ocr/ocr";
import { extractTextFromPdf } from "../lib/ocr/pdf";
import { cleanExtractedText } from "../lib/ocr/text";
import type { ThemeId } from "../lib/settings";

interface HomePageProps {
  initialDoc: CurrentDocument | null;
  onStartReading: (doc: CurrentDocument, mode: "review" | "reader") => void;
}

const COMFORT_PRESETS: Array<{
  id: string;
  labelEn: string;
  labelAr: string;
  theme: ThemeId;
  fontSize: number;
  lineSpacing: number;
  sample: string;
}> = [
  {
    id: "calm-cream",
    labelEn: "Calm Cream · Medium",
    labelAr: "كريمي هادئ · متوسط",
    theme: "cream",
    fontSize: 20,
    lineSpacing: 1.7,
    sample: "Easy contrast with gentle spacing.",
  },
  {
    id: "warm-peach",
    labelEn: "Warm Peach · Spacious",
    labelAr: "خوخي دافئ · مريح",
    theme: "peach",
    fontSize: 22,
    lineSpacing: 1.9,
    sample: "Extra breathing room between lines.",
  },
  {
    id: "dark-focus",
    labelEn: "Dark Mode · Large",
    labelAr: "الوضع الداكن · كبير",
    theme: "dark",
    fontSize: 24,
    lineSpacing: 1.8,
    sample: "Low-glare dark background.",
  },
];

export function HomePage({ initialDoc, onStartReading }: HomePageProps) {
  const { settings, updateSettings } = useReadingSettings();
  const m = getMessages(settings.uiLang);

  const [title, setTitle] = useState(initialDoc?.title ?? "");
  const [text, setText] = useState(initialDoc?.text ?? "");
  const [langOverride, setLangOverride] = useState<DetectedLanguage | "auto">(
    initialDoc?.langOverride ?? "auto"
  );
  const [ocrLang, setOcrLang] = useState<OcrLanguageOption>("eng+ara");
  const [extractStatus, setExtractStatus] = useState<string | null>(null);
  const [extractError, setExtractError] = useState<string | null>(null);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setExtractError(null);
    const cleanName = file.name.replace(/\.[^.]+$/, "");
    const lower = file.name.toLowerCase();

    try {
      let extracted = "";
      let routeToReview = false;

      if (lower.endsWith(".pdf") || file.type === "application/pdf") {
        setExtractStatus(m.home.extracting);
        const result = await extractTextFromPdf(file, ocrLang, (label, frac) => {
          setExtractStatus(`${label} (${Math.round(frac * 100)}%)`);
        });
        extracted = result.text;
        routeToReview = true;
      } else if (file.type.startsWith("image/") || /\.(png|jpe?g|webp|bmp)$/i.test(lower)) {
        setExtractStatus(m.home.extracting);
        extracted = await extractTextFromImage(file, ocrLang, (p) => {
          setExtractStatus(`${m.home.extracting} (${Math.round(p.progress * 100)}%)`);
        });
        routeToReview = true;
      } else {
        extracted = cleanExtractedText(await file.text());
      }

      if (!extracted.trim()) {
        setExtractError(m.home.ocrError);
        return;
      }

      setTitle(cleanName);
      setText(extracted);

      if (routeToReview) {
        onStartReading(
          {
            id: `doc-${Date.now()}`,
            title: cleanName || "Scanned document",
            text: extracted,
            langOverride,
            sentenceIndex: 0,
          },
          "review"
        );
      }
    } catch {
      setExtractError(m.home.ocrError);
    } finally {
      setExtractStatus(null);
      e.target.value = "";
    }
  };

  const applySample = (key: keyof typeof SAMPLE_TEXTS) => {
    const sample = SAMPLE_TEXTS[key];
    setTitle(sample.title);
    setText(sample.text);
    setLangOverride("auto");
    setExtractError(null);
  };

  const launch = (mode: "review" | "reader") => {
    if (!text.trim()) return;
    onStartReading(
      {
        id: initialDoc?.id ?? `doc-${Date.now()}`,
        title: title.trim() || "Untitled reading",
        text: text.trim(),
        langOverride,
        sentenceIndex: 0,
      },
      mode
    );
  };

  return (
    <div className="page-stack">
      <section className="hero-card">
        <h1>📚 Dyslexia Helper</h1>
        <p className="subtitle">Read and study independently with personalized reading support</p>
        <p className="privacy-pill">No login needed. Everything stays in your browser. Your privacy is protected.</p>
      </section>

      <section className="panel" style={{ textAlign: "center", padding: "32px 20px" }}>
        <h2 style={{ fontSize: "24px", marginBottom: "12px" }}>📤 Upload Your Study Material</h2>
        <p style={{ marginBottom: "24px", fontSize: "16px", color: "#666" }}>
          Upload a PDF, Word document, image, or text file to start reading with customized display
        </p>

        <label className="btn btn-primary" style={{ display: "inline-block", padding: "12px 24px", fontSize: "16px", cursor: "pointer" }}>
          Choose File
          <input
            type="file"
            accept=".txt,.pdf,.docx,.doc,image/png,image/jpeg,image/webp,text/plain,application/pdf"
            onChange={handleFileUpload}
            hidden
            style={{ display: "none" }}
          />
        </label>

        <p style={{ marginTop: "16px", fontSize: "14px", color: "#999" }}>Or try an example:</p>

        <div className="sample-row" style={{ marginTop: "12px" }}>
          <button type="button" className="btn btn-secondary" onClick={() => applySample("en")}>
            English Example
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => applySample("ar")}>
            Arabic Example
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => applySample("mixed")}>
            Mixed Text
          </button>
        </div>
      </section>

        {extractStatus && (
          <div className="notice-banner" role="status" style={{ marginTop: "0.75rem" }}>
            {extractStatus}
          </div>
        )}
        {extractError && (
          <div className="warning-banner" role="alert">
            {extractError}
          </div>
        )}

        <div className="form-grid">
          <label className="field">
            <span>{m.home.titleLabel}</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={m.home.titlePlaceholder}
            />
          </label>

          <label className="field">
            <span>{m.home.langOverride}</span>
            <select
              value={langOverride}
              onChange={(e) => setLangOverride(e.target.value as DetectedLanguage | "auto")}
            >
              <option value="auto">{m.home.langAuto}</option>
              <option value="en">{m.home.langEn}</option>
              <option value="ar">{m.home.langAr}</option>
            </select>
          </label>

          <label className="field">
            <span>{m.home.ocrLangLabel}</span>
            <select
              value={ocrLang}
              onChange={(e) => setOcrLang(e.target.value as OcrLanguageOption)}
            >
              <option value="eng+ara">{m.home.ocrLangBoth}</option>
              <option value="eng">{m.home.ocrLangEn}</option>
              <option value="ara">{m.home.ocrLangAr}</option>
            </select>
          </label>
        </div>

        <label className="field">
          <span>{m.home.textLabel}</span>
          <textarea
            rows={8}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={m.home.textPlaceholder}
            dir="auto"
          />
        </label>

        <div className="button-row">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!text.trim()}
            onClick={() => launch("reader")}
          >
            {m.home.readNowBtn}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!text.trim()}
            onClick={() => launch("review")}
          >
            {m.home.reviewBtn}
          </button>
        </div>
      </section>

      <section className="panel">
        <h2>🎨 Customize Your Reading</h2>
        <p className="muted-note">Make text easier to read by adjusting fonts, spacing, and colors. Find your perfect reading settings.</p>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "20px" }}>
          <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "14px", fontWeight: "500" }}>Font Size: {settings.fontSize}px</span>
            <input
              type="range"
              min="14"
              max="32"
              value={settings.fontSize}
              onChange={(e) => updateSettings({ fontSize: parseInt(e.target.value) })}
              style={{ cursor: "pointer" }}
            />
          </label>

          <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "14px", fontWeight: "500" }}>Line Height: {settings.lineSpacing.toFixed(1)}</span>
            <input
              type="range"
              min="1.3"
              max="2.4"
              step="0.1"
              value={settings.lineSpacing}
              onChange={(e) => updateSettings({ lineSpacing: parseFloat(e.target.value) })}
              style={{ cursor: "pointer" }}
            />
          </label>

          <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "14px", fontWeight: "500" }}>Letter Spacing: {settings.letterSpacing}px</span>
            <input
              type="range"
              min="0"
              max="6"
              step="0.5"
              value={settings.letterSpacing}
              onChange={(e) => updateSettings({ letterSpacing: parseFloat(e.target.value) })}
              style={{ cursor: "pointer" }}
            />
          </label>

          <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "14px", fontWeight: "500" }}>Theme</span>
            <select
              value={settings.theme}
              onChange={(e) => updateSettings({ theme: e.target.value as ThemeId })}
              style={{ padding: "8px", borderRadius: "4px", border: "1px solid #ddd", fontFamily: "inherit" }}
            >
              <option value="cream">Cream</option>
              <option value="peach">Peach</option>
              <option value="grey">Grey</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
        </div>
      </section>

      <section className="panel">
        <h2>{m.home.quickComfortTitle}</h2>
        <p className="muted-note">{m.home.quickComfortHint}</p>
        <div className="preset-grid">
          {COMFORT_PRESETS.map((preset) => {
            const active =
              settings.theme === preset.theme && settings.fontSize === preset.fontSize;
            return (
              <button
                key={preset.id}
                type="button"
                className={`preset-card theme-preview-${preset.theme}${active ? " is-selected" : ""}`}
                onClick={() =>
                  updateSettings({
                    theme: preset.theme,
                    fontSize: preset.fontSize,
                    lineSpacing: preset.lineSpacing,
                  })
                }
              >
                <strong>{settings.uiLang === "ar" ? preset.labelAr : preset.labelEn}</strong>
                <span>{preset.sample}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
