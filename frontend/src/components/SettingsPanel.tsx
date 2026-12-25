import { useEffect, useState } from "react";
import { useReadingSettings } from "../hooks/useReadingSettings";
import { getMessages } from "../i18n";
import { api, type VoiceOption } from "../lib/api";
import {
  SETTINGS_LIMITS,
  type FontId,
  type HighlightMode,
  type ThemeId,
} from "../lib/settings";
import { Stepper } from "./Stepper";

interface SettingsPanelProps {
  contentLang: "ar" | "en" | "mixed";
}

const THEME_IDS: ThemeId[] = ["cream", "peach", "grey", "light", "dark"];
const FONT_IDS: FontId[] = ["sans", "serif", "dyslexic"];
const HIGHLIGHT_IDS: HighlightMode[] = ["word", "sentence", "off"];

const FALLBACK_VOICES: VoiceOption[] = [
  { id: "en-US-JennyNeural", lang: "en", label_en: "Jenny (US English)", label_ar: "جيني (الإنجليزية الأمريكية)", gender: "female", region: "en-US" },
  { id: "en-US-GuyNeural", lang: "en", label_en: "Guy (US English)", label_ar: "جاي (الإنجليزية الأمريكية)", gender: "male", region: "en-US" },
  { id: "en-GB-SoniaNeural", lang: "en", label_en: "Sonia (UK English)", label_ar: "سونيا (الإنجليزية البريطانية)", gender: "female", region: "en-GB" },
  { id: "en-GB-RyanNeural", lang: "en", label_en: "Ryan (UK English)", label_ar: "رايان (الإنجليزية البريطانية)", gender: "male", region: "en-GB" },
  { id: "ar-EG-SalmaNeural", lang: "ar", label_en: "Salma (Egyptian Arabic)", label_ar: "سلمى (العربية المصرية)", gender: "female", region: "ar-EG" },
  { id: "ar-EG-ShakirNeural", lang: "ar", label_en: "Shakir (Egyptian Arabic)", label_ar: "شاكر (العربية المصرية)", gender: "male", region: "ar-EG" },
  { id: "ar-SA-ZariyahNeural", lang: "ar", label_en: "Zariyah (Saudi Arabic)", label_ar: "زارية (العربية السعودية)", gender: "female", region: "ar-SA" },
  { id: "ar-SA-HamedNeural", lang: "ar", label_en: "Hamed (Saudi Arabic)", label_ar: "حامد (العربية السعودية)", gender: "male", region: "ar-SA" },
];

export function SettingsPanel({ contentLang }: SettingsPanelProps) {
  const { settings, updateSettings, resetSettings } = useReadingSettings();
  const m = getMessages(settings.uiLang);
  const [voices, setVoices] = useState<VoiceOption[]>(FALLBACK_VOICES);

  useEffect(() => {
    let active = true;
    void api
      .voices()
      .then((res) => {
        if (active && res.voices.length > 0) setVoices(res.voices);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const enVoices = voices.filter((v) => v.lang === "en");
  const arVoices = voices.filter((v) => v.lang === "ar");

  return (
    <aside className="panel settings-panel" aria-label={m.settings.title}>
      <div className="panel-header">
        <h2>{m.settings.title}</h2>
        <button type="button" className="btn btn-secondary" onClick={resetSettings}>
          {m.settings.reset}
        </button>
      </div>

      <div className="settings-grid">
        <Stepper
          label={m.settings.fontSize}
          value={settings.fontSize}
          min={SETTINGS_LIMITS.fontSize.min}
          max={SETTINGS_LIMITS.fontSize.max}
          step={SETTINGS_LIMITS.fontSize.step}
          displayValue={`${settings.fontSize}px`}
          onChange={(fontSize) => updateSettings({ fontSize })}
        />

        <Stepper
          label={m.settings.lineSpacing}
          value={settings.lineSpacing}
          min={SETTINGS_LIMITS.lineSpacing.min}
          max={SETTINGS_LIMITS.lineSpacing.max}
          step={SETTINGS_LIMITS.lineSpacing.step}
          displayValue={settings.lineSpacing.toFixed(1)}
          onChange={(lineSpacing) => updateSettings({ lineSpacing })}
        />

        <Stepper
          label={m.settings.wordSpacing}
          value={settings.wordSpacing}
          min={SETTINGS_LIMITS.wordSpacing.min}
          max={SETTINGS_LIMITS.wordSpacing.max}
          step={SETTINGS_LIMITS.wordSpacing.step}
          displayValue={`${settings.wordSpacing}px`}
          onChange={(wordSpacing) => updateSettings({ wordSpacing })}
        />

        {contentLang === "ar" ? (
          <p className="muted-note">{m.settings.letterSpacingArabicNote}</p>
        ) : (
          <Stepper
            label={m.settings.letterSpacing}
            value={settings.letterSpacing}
            min={SETTINGS_LIMITS.letterSpacing.min}
            max={SETTINGS_LIMITS.letterSpacing.max}
            step={SETTINGS_LIMITS.letterSpacing.step}
            displayValue={`${settings.letterSpacing}px`}
            onChange={(letterSpacing) => updateSettings({ letterSpacing })}
          />
        )}

        <Stepper
          label={m.settings.lineWidth}
          value={settings.lineWidth}
          min={SETTINGS_LIMITS.lineWidth.min}
          max={SETTINGS_LIMITS.lineWidth.max}
          step={SETTINGS_LIMITS.lineWidth.step}
          displayValue={`${settings.lineWidth}ch`}
          onChange={(lineWidth) => updateSettings({ lineWidth })}
        />
      </div>

      <div className="setting-group">
        <span className="setting-title">{m.settings.theme}</span>
        <div className="chip-row">
          {THEME_IDS.map((theme) => (
            <button
              key={theme}
              type="button"
              className={`chip${settings.theme === theme ? " is-selected" : ""}`}
              onClick={() => updateSettings({ theme })}
            >
              {m.settings.themes[theme]}
            </button>
          ))}
        </div>
      </div>

      <div className="setting-group">
        <span className="setting-title">{m.settings.font}</span>
        <div className="chip-row">
          {FONT_IDS.map((font) => (
            <button
              key={font}
              type="button"
              className={`chip${settings.font === font ? " is-selected" : ""}`}
              onClick={() => updateSettings({ font })}
            >
              {m.settings.fonts[font]}
            </button>
          ))}
        </div>
      </div>

      <div className="setting-group">
        <span className="setting-title">{m.settings.highlight}</span>
        <div className="chip-row">
          {HIGHLIGHT_IDS.map((mode) => (
            <button
              key={mode}
              type="button"
              className={`chip${settings.highlightMode === mode ? " is-selected" : ""}`}
              onClick={() => updateSettings({ highlightMode: mode })}
            >
              {m.settings.highlights[mode]}
            </button>
          ))}
        </div>
      </div>

      <div className="form-grid">
        <label className="field">
          <span>{m.settings.voiceEn}</span>
          <select
            value={settings.selectedVoiceEn}
            onChange={(e) => updateSettings({ selectedVoiceEn: e.target.value })}
          >
            {enVoices.map((v) => (
              <option key={v.id} value={v.id}>
                {settings.uiLang === "ar" ? v.label_ar : v.label_en}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>{m.settings.voiceAr}</span>
          <select
            value={settings.selectedVoiceAr}
            onChange={(e) => updateSettings({ selectedVoiceAr: e.target.value })}
          >
            {arVoices.map((v) => (
              <option key={v.id} value={v.id}>
                {settings.uiLang === "ar" ? v.label_ar : v.label_en}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="checkbox-row">
        <input
          type="checkbox"
          checked={settings.lineFocus}
          onChange={(e) => updateSettings({ lineFocus: e.target.checked })}
        />
        <span>{m.settings.lineFocus}</span>
      </label>

      <label className="checkbox-row">
        <input
          type="checkbox"
          checked={settings.preferCloudVoice}
          onChange={(e) => updateSettings({ preferCloudVoice: e.target.checked })}
        />
        <span>{m.settings.onlineVoice}</span>
      </label>
    </aside>
  );
}
