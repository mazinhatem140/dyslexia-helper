import { useEffect, useMemo, useRef, useState } from "react";
import { AIPanel } from "../components/AIPanel";
import { PlayerBar } from "../components/PlayerBar";
import { SettingsPanel } from "../components/SettingsPanel";
import { TextView } from "../components/TextView";
import { WordCard } from "../components/WordCard";
import { useAuth } from "../hooks/useAuth";
import { useReadingSettings } from "../hooks/useReadingSettings";
import { useSpeechPlayer } from "../hooks/useSpeechPlayer";
import { getMessages } from "../i18n";
import {
  api,
  type ExplainResponse,
  type SimplifyResponse,
  type SummarizeResponse,
} from "../lib/api";
import type { CurrentDocument } from "../lib/currentText";
import { detectLanguage, resolveDirection } from "../lib/language";
import { recordReadingActivity, upsertDocument } from "../lib/library";
import { segmentText, type SentenceSegment, type WordToken } from "../lib/segment";
import { applySettingsToDocument, DEFAULT_SETTINGS } from "../lib/settings";

interface ReaderPageProps {
  doc: CurrentDocument | null;
  onUpdatePosition: (sentenceIndex: number) => void;
  onGoHome: () => void;
}

export function ReaderPage({ doc, onUpdatePosition, onGoHome }: ReaderPageProps) {
  const { settings, updateSettings } = useReadingSettings();
  const { user, refreshUser } = useAuth();
  const m = getMessages(settings.uiLang);

  const [displayText, setDisplayText] = useState(doc?.text ?? "");
  const [tashkeelBusy, setTashkeelBusy] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAI, setShowAI] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [autoScrollEnabled, setAutoScrollEnabled] = useState(true);
  const [suggestionDismissed, setSuggestionDismissed] = useState(false);
  const [askCloudSaveConsent, setAskCloudSaveConsent] = useState(false);

  const [selectedWord, setSelectedWord] = useState<{
    word: WordToken;
    sentence: SentenceSegment;
  } | null>(null);
  const [wordLoading, setWordLoading] = useState(false);
  const [wordExplanation, setWordExplanation] = useState<ExplainResponse | null>(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [simplifyResult, setSimplifyResult] = useState<SimplifyResponse | null>(null);
  const [summarizeResult, setSummarizeResult] = useState<SummarizeResponse | null>(null);

  const [askCloudConsent, setAskCloudConsent] = useState(false);

  useEffect(() => {
    setDisplayText(doc?.text ?? "");
    setSelectedWord(null);
    setWordExplanation(null);
    setSimplifyResult(null);
    setSummarizeResult(null);
    setAutoScrollEnabled(true);
  }, [doc?.id, doc?.text]);

  // Pause auto-scroll when the user scrolls manually with wheel or touch (Phase 3 F1)
  useEffect(() => {
    const pauseScroll = () => setAutoScrollEnabled(false);
    window.addEventListener("wheel", pauseScroll, { passive: true });
    window.addEventListener("touchmove", pauseScroll, { passive: true });
    return () => {
      window.removeEventListener("wheel", pauseScroll);
      window.removeEventListener("touchmove", pauseScroll);
    };
  }, []);

  // Track reading/listening time cleanly on unmount
  const openedAtRef = useRef<number>(Date.now());
  useEffect(() => {
    openedAtRef.current = Date.now();
    return () => {
      if (!doc) return;
      const elapsedSec = Math.round((Date.now() - openedAtRef.current) / 1000);
      if (elapsedSec >= 5) {
        recordReadingActivity(elapsedSec, false);
        if (user) {
          void api.recordRemoteActivity({ delta_seconds: elapsedSec, finished_doc: false }).catch(() => {});
        }
      }
    };
  }, [doc, user]);

  const effectiveLang = useMemo(() => {
    if (!doc) return "en" as const;
    if (doc.langOverride === "ar" || doc.langOverride === "en" || doc.langOverride === "mixed") {
      return doc.langOverride;
    }
    const detected = detectLanguage(displayText);
    return detected === "unknown" ? "en" : detected;
  }, [doc, displayText]);

  const direction = useMemo(
    () => (doc ? resolveDirection(doc.langOverride, displayText) : "ltr"),
    [doc, displayText]
  );

  useEffect(() => {
    const langForSpacing = effectiveLang === "ar" ? "ar" : effectiveLang === "mixed" ? "mixed" : "en";
    applySettingsToDocument(settings, langForSpacing);
  }, [settings, effectiveLang]);

  const segmented = useMemo(
    () => segmentText(displayText, effectiveLang),
    [displayText, effectiveLang]
  );

  const player = useSpeechPlayer(segmented.sentences, settings, {
    initialSentenceIndex: doc?.sentenceIndex ?? 0,
    onSentencePosition: onUpdatePosition,
    onDocumentComplete: () => {
      recordReadingActivity(0, true);
      if (user) {
        void api.recordRemoteActivity({ delta_seconds: 0, finished_doc: true }).catch(() => {});
      }
    },
    onFallbackNotice: () => m.reader.fallbackNotice,
    onWordTimingFallbackNotice: () => m.reader.wordTimingFallback,
  });

  useEffect(() => {
    if (settings.preferCloudVoice && !settings.cloudVoiceConsent) {
      setAskCloudConsent(true);
    }
  }, [settings.preferCloudVoice, settings.cloudVoiceConsent]);

  // Suggest saving comfort defaults if user noticeably adjusted spacing/size (FR-43)
  const showComfortSuggestion =
    !suggestionDismissed &&
    user !== null &&
    (settings.fontSize >= DEFAULT_SETTINGS.fontSize + 4 ||
      settings.lineSpacing >= DEFAULT_SETTINGS.lineSpacing + 0.3);

  if (!doc) {
    return (
      <section className="panel">
        <h1>{m.reader.noTextTitle}</h1>
        <p>{m.reader.noTextBody}</p>
        <button type="button" className="btn btn-primary" onClick={onGoHome}>
          {m.reader.goHome}
        </button>
      </section>
    );
  }

  const handleWordClick = async (word: WordToken, sentence: SentenceSegment) => {
    setSelectedWord({ word, sentence });
    setWordLoading(true);
    setWordExplanation(null);
    try {
      const res = await api.explainWord({
        word: word.text,
        context: sentence.text,
        lang: sentence.lang,
        consent: settings.cloudAiConsent,
      });
      setWordExplanation(res);
    } catch {
      setWordExplanation({
        word: word.text,
        lang: sentence.lang,
        definition:
          sentence.lang === "ar"
            ? `تعذّر الاتصال بالمساعد الخلفي الآن، يمكنك الاستماع إلى «${word.text}» في السياق.`
            : `Backend helper offline right now — press Listen to hear "${word.text}" in context.`,
        example: sentence.text,
        source: "local",
        label_en: "Offline word helper",
        label_ar: "مساعد محلي للكلمة",
      });
    } finally {
      setWordLoading(false);
    }
  };

  const handleToggleTashkeel = async () => {
    if (settings.tashkeelEnabled) {
      updateSettings({ tashkeelEnabled: false });
      setDisplayText(doc.text);
      return;
    }
    setTashkeelBusy(true);
    try {
      const res = await api.tashkeel({ text: doc.text });
      setDisplayText(res.diacritized);
      updateSettings({ tashkeelEnabled: true });
    } catch {
      setDisplayText(doc.text);
    } finally {
      setTashkeelBusy(false);
    }
  };

  const handleSimplifyParagraph = async () => {
    const activeSentence = segmented.sentences[player.activeSentenceIndex];
    const paraIndex = activeSentence?.paragraphIndex ?? 0;
    const paraText =
      segmented.paragraphs[paraIndex]?.sentences.map((s) => s.text).join(" ") || displayText;

    setShowAI(true);
    setAiLoading(true);
    setSummarizeResult(null);
    try {
      const res = await api.simplify({
        text: paraText,
        lang: activeSentence?.lang,
        consent: settings.cloudAiConsent,
      });
      setSimplifyResult(res);
    } catch {
      setSimplifyResult({
        original: paraText,
        simplified: paraText,
        lang: activeSentence?.lang ?? "en",
        source: "local",
        label_en: "Backend unavailable — showing original text",
        label_ar: "الخادم غير متصل — يُعرض النص الأصلي",
        safety_warning: null,
      });
    } finally {
      setAiLoading(false);
    }
  };

  const handleSummarize = async () => {
    setShowAI(true);
    setAiLoading(true);
    setSimplifyResult(null);
    try {
      const res = await api.summarize({
        text: displayText,
        lang: effectiveLang === "ar" ? "ar" : "en",
        consent: settings.cloudAiConsent,
      });
      setSummarizeResult(res);
    } catch {
      const fallbackBullets = segmented.sentences.slice(0, 3).map((s) => s.text);
      setSummarizeResult({
        bullets: fallbackBullets,
        lang: effectiveLang === "ar" ? "ar" : "en",
        source: "local",
        label_en: "Offline preview summary — check against original",
        label_ar: "ملخص أولي محلي — راجع النص الأصلي",
        safety_warning: null,
      });
    } finally {
      setAiLoading(false);
    }
  };

  const performSave = async (withConsent: boolean) => {
    upsertDocument({
      id: doc.id,
      title: doc.title,
      text: doc.text,
      lastSentenceIndex: player.activeSentenceIndex,
    });
    if (user) {
      await api.saveRemoteDocument(doc.id, {
        title: doc.title,
        text: doc.text,
        last_sentence_index: player.activeSentenceIndex,
        consent: withConsent,
      });
      await refreshUser();
    }
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleSaveToLibrary = () => {
    if (user && !user.cloud_consent) {
      setAskCloudSaveConsent(true);
      return;
    }
    void performSave(Boolean(user?.cloud_consent)).catch(() => {
      setSavedNotice(true);
    });
  };

  return (
    <div className="page-stack reader-page">
      <div className="reader-topbar">
        <div>
          <h1>{doc.title}</h1>
          <p className="muted-note">{m.reader.tapWordHint}</p>
        </div>

        <div className="toolbar-actions">
          <button type="button" className="btn btn-secondary" onClick={handleSaveToLibrary}>
            {m.reader.saveLibrary}
          </button>
          {effectiveLang !== "en" && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={tashkeelBusy}
              onClick={handleToggleTashkeel}
            >
              {settings.tashkeelEnabled ? m.reader.tashkeelOn : m.reader.tashkeelOff}
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={handleSimplifyParagraph}>
            {m.reader.simplifyParagraph}
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleSummarize}>
            {m.reader.summarizeText}
          </button>
          <button
            type="button"
            className={`btn ${showSettings ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setShowSettings((prev) => !prev)}
          >
            {m.reader.settings}
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="notice-banner" role="status">
          {m.reader.savedToast}
        </div>
      )}

      {askCloudSaveConsent && (
        <div className="panel consent-card" role="dialog" aria-label={m.reader.saveLibrary}>
          <p>{m.account.storageConsentNote}</p>
          <div className="button-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setAskCloudSaveConsent(false);
                void performSave(true);
              }}
            >
              {m.reader.saveLibrary}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setAskCloudSaveConsent(false)}
            >
              {m.wordCard.close}
            </button>
          </div>
        </div>
      )}

      {askCloudConsent && (
        <div className="panel consent-card" role="dialog" aria-label={m.reader.consentTitle}>
          <h3>{m.reader.consentTitle}</h3>
          <p>{m.reader.consentBody}</p>
          <div className="button-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                updateSettings({ cloudVoiceConsent: true, preferCloudVoice: true });
                setAskCloudConsent(false);
                player.switchToCloudAndPlay(player.activeSentenceIndex);
              }}
            >
              {m.reader.consentAllow}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                updateSettings({ cloudVoiceConsent: false, preferCloudVoice: false });
                setAskCloudConsent(false);
              }}
            >
              {m.reader.consentKeepDevice}
            </button>
          </div>
        </div>
      )}

      {player.deviceFailedAtSentence !== null && (
        <div className="panel consent-card" role="dialog" aria-label={m.reader.deviceFailedTitle}>
          <h3>{m.reader.deviceFailedTitle}</h3>
          <p>{m.reader.deviceFailedBody}</p>
          <div className="button-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                const resumeIdx = player.deviceFailedAtSentence ?? player.activeSentenceIndex;
                updateSettings({ cloudVoiceConsent: true, preferCloudVoice: true });
                player.switchToCloudAndPlay(resumeIdx);
              }}
            >
              {m.reader.consentAllow}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => player.switchToVisualPacing()}
            >
              {m.reader.useVisualPacing}
            </button>
          </div>
        </div>
      )}

      {!autoScrollEnabled && player.status === "playing" && (
        <div className="notice-banner" role="status">
          <span>{m.reader.autoScrollPaused}</span>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setAutoScrollEnabled(true)}
          >
            {m.reader.resumeAutoScroll}
          </button>
        </div>
      )}

      {showComfortSuggestion && (
        <div className="notice-banner" role="status">
          <span>{m.reader.suggestionPrompt}</span>
          <div className="button-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                void api
                  .updateAccountSettings({
                    settings: settings as unknown as Record<string, unknown>,
                  })
                  .catch(() => {});
                setSuggestionDismissed(true);
              }}
            >
              {m.reader.suggestionSave}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setSuggestionDismissed(true)}
            >
              {m.reader.suggestionDismiss}
            </button>
          </div>
        </div>
      )}

      {player.notice && (
        <div className="notice-banner" role="status">
          <span>{player.notice}</span>
          <button type="button" className="btn btn-secondary" onClick={player.clearNotice}>
            ✕
          </button>
        </div>
      )}

      <PlayerBar
        messages={m}
        status={player.status}
        speechRate={settings.speechRate}
        hasSentences={segmented.sentences.length > 0}
        onTogglePlay={player.togglePlayPause}
        onStop={player.stop}
        onPrevious={player.previous}
        onNext={player.next}
        onRateChange={(speechRate) => updateSettings({ speechRate })}
      />

      {showSettings && (
        <SettingsPanel
          contentLang={
            effectiveLang === "ar" ? "ar" : effectiveLang === "mixed" ? "mixed" : "en"
          }
        />
      )}

      {selectedWord && (
        <WordCard
          messages={m}
          uiLang={settings.uiLang}
          wordText={selectedWord.word.text}
          wordLang={selectedWord.sentence.lang}
          loading={wordLoading}
          explanation={wordExplanation}
          onListenWord={() =>
            player.speakSingleWord(selectedWord.word.text, selectedWord.sentence.lang)
          }
          onJumpHere={() => player.playFrom(selectedWord.sentence.id)}
          onClose={() => setSelectedWord(null)}
        />
      )}

      {showAI && (
        <AIPanel
          messages={m}
          uiLang={settings.uiLang}
          loading={aiLoading}
          simplifyResult={simplifyResult}
          summarizeResult={summarizeResult}
          cloudAiConsent={settings.cloudAiConsent}
          onToggleConsent={(cloudAiConsent) => updateSettings({ cloudAiConsent })}
          onClose={() => setShowAI(false)}
        />
      )}

      <TextView
        paragraphs={segmented.paragraphs}
        direction={direction}
        activeSentenceIndex={player.activeSentenceIndex}
        activeWord={player.activeWord}
        highlightMode={player.effectiveHighlightMode}
        lineFocus={settings.lineFocus}
        autoScrollEnabled={autoScrollEnabled}
        onWordClick={handleWordClick}
      />
    </div>
  );
}
