export type ThemeId = "cream" | "peach" | "grey" | "light" | "dark";
export type FontId = "sans" | "serif" | "dyslexic";
export type HighlightMode = "word" | "sentence" | "off";
export type UILanguage = "en" | "ar";

export interface ReadingSettings {
  uiLang: UILanguage;
  fontSize: number; // px: 14..32
  lineSpacing: number; // unitless: 1.3..2.4
  wordSpacing: number; // px: 0..16
  letterSpacing: number; // px: 0..6 (forced to 0 for Arabic)
  lineWidth: number; // ch: 45..80
  theme: ThemeId;
  font: FontId;
  highlightMode: HighlightMode;
  lineFocus: boolean;
  tashkeelEnabled: boolean;
  speechRate: number; // 0.5..2.0
  preferCloudVoice: boolean;
  cloudVoiceConsent: boolean;
  cloudAiConsent: boolean;
  selectedVoiceEn: string;
  selectedVoiceAr: string;
  // Advanced customization
  fontFamily?: string;
  fontWeight?: string;
  textColor?: string;
  backgroundColor?: string;
  readingLayout?: string;
  textAlign?: string;
  enableHighlighting?: boolean;
  enableFocusMode?: boolean;
  enhancedArabic?: boolean;
  language?: string;
}

export const SETTINGS_LIMITS = {
  fontSize: { min: 14, max: 32, step: 2 },
  lineSpacing: { min: 1.3, max: 2.4, step: 0.1 },
  wordSpacing: { min: 0, max: 16, step: 2 },
  letterSpacing: { min: 0, max: 6, step: 0.5 },
  lineWidth: { min: 45, max: 80, step: 5 },
  speechRate: { min: 0.5, max: 2.0, step: 0.1 },
} as const;

export const DEFAULT_SETTINGS: ReadingSettings = {
  uiLang: "en",
  fontSize: 20,
  lineSpacing: 1.7,
  wordSpacing: 4,
  letterSpacing: 0.5,
  lineWidth: 62,
  theme: "cream",
  font: "sans",
  highlightMode: "word",
  lineFocus: false,
  tashkeelEnabled: false,
  speechRate: 1.0,
  preferCloudVoice: false,
  cloudVoiceConsent: false,
  cloudAiConsent: false,
  selectedVoiceEn: "en-US-JennyNeural",
  selectedVoiceAr: "ar-EG-SalmaNeural",
};

const VALID_THEMES: ReadonlySet<ThemeId> = new Set(["cream", "peach", "grey", "light", "dark"]);
const VALID_FONTS: ReadonlySet<FontId> = new Set(["sans", "serif", "dyslexic"]);
const VALID_HIGHLIGHTS: ReadonlySet<HighlightMode> = new Set(["word", "sentence", "off"]);

export const SETTINGS_STORAGE_KEY = "readassist.settings.v1";

function clamp(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

/** Validate and clamp untrusted settings (e.g., from localStorage). */
export function sanitizeSettings(raw: unknown): ReadingSettings {
  const input = (raw && typeof raw === "object" ? raw : {}) as Partial<ReadingSettings>;
  const uiLang: UILanguage = input.uiLang === "ar" ? "ar" : "en";

  return {
    uiLang,
    fontSize: Math.round(clamp(input.fontSize, SETTINGS_LIMITS.fontSize.min, SETTINGS_LIMITS.fontSize.max, DEFAULT_SETTINGS.fontSize)),
    lineSpacing: Number(clamp(input.lineSpacing, SETTINGS_LIMITS.lineSpacing.min, SETTINGS_LIMITS.lineSpacing.max, DEFAULT_SETTINGS.lineSpacing).toFixed(1)),
    wordSpacing: Math.round(clamp(input.wordSpacing, SETTINGS_LIMITS.wordSpacing.min, SETTINGS_LIMITS.wordSpacing.max, DEFAULT_SETTINGS.wordSpacing)),
    letterSpacing: Number(clamp(input.letterSpacing, SETTINGS_LIMITS.letterSpacing.min, SETTINGS_LIMITS.letterSpacing.max, DEFAULT_SETTINGS.letterSpacing).toFixed(1)),
    lineWidth: Math.round(clamp(input.lineWidth, SETTINGS_LIMITS.lineWidth.min, SETTINGS_LIMITS.lineWidth.max, DEFAULT_SETTINGS.lineWidth)),
    theme: VALID_THEMES.has(input.theme as ThemeId) ? (input.theme as ThemeId) : DEFAULT_SETTINGS.theme,
    font: VALID_FONTS.has(input.font as FontId) ? (input.font as FontId) : DEFAULT_SETTINGS.font,
    highlightMode: VALID_HIGHLIGHTS.has(input.highlightMode as HighlightMode)
      ? (input.highlightMode as HighlightMode)
      : DEFAULT_SETTINGS.highlightMode,
    lineFocus: Boolean(input.lineFocus),
    tashkeelEnabled: Boolean(input.tashkeelEnabled),
    speechRate: Number(clamp(input.speechRate, SETTINGS_LIMITS.speechRate.min, SETTINGS_LIMITS.speechRate.max, DEFAULT_SETTINGS.speechRate).toFixed(1)),
    preferCloudVoice: Boolean(input.preferCloudVoice),
    cloudVoiceConsent: Boolean(input.cloudVoiceConsent),
    cloudAiConsent: Boolean(input.cloudAiConsent),
    selectedVoiceEn:
      typeof input.selectedVoiceEn === "string" && input.selectedVoiceEn.trim()
        ? input.selectedVoiceEn
        : DEFAULT_SETTINGS.selectedVoiceEn,
    selectedVoiceAr:
      typeof input.selectedVoiceAr === "string" && input.selectedVoiceAr.trim()
        ? input.selectedVoiceAr
        : DEFAULT_SETTINGS.selectedVoiceAr,
  };
}

export function effectiveLetterSpacing(settings: ReadingSettings, contentLang: "ar" | "en" | "mixed"): number {
  // Arabic letters connect; adding letter-spacing breaks cursive joins (FR-12).
  return contentLang === "ar" ? 0 : settings.letterSpacing;
}

export function loadSettings(): ReadingSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: ReadingSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(sanitizeSettings(settings)));
  } catch {
    // Ignore storage quota errors
  }
}

export function applySettingsToDocument(settings: ReadingSettings, contentLang: "ar" | "en" | "mixed" = "en"): void {
  const root = document.documentElement;
  root.dataset.theme = settings.theme;
  root.dataset.font = settings.font;
  root.style.setProperty("--reader-font-size", `${settings.fontSize}px`);
  root.style.setProperty("--reader-line-spacing", String(settings.lineSpacing));
  root.style.setProperty("--reader-word-spacing", `${settings.wordSpacing}px`);
  root.style.setProperty("--reader-letter-spacing", `${effectiveLetterSpacing(settings, contentLang)}px`);
  root.style.setProperty("--reader-line-width", `${settings.lineWidth}ch`);
}
