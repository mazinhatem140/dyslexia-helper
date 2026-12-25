import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  applySettingsToDocument,
  DEFAULT_SETTINGS,
  loadSettings,
  sanitizeSettings,
  saveSettings,
  type ReadingSettings,
} from "../lib/settings";

interface SettingsContextValue {
  settings: ReadingSettings;
  updateSettings: (patch: Partial<ReadingSettings>) => void;
  resetSettings: () => void;
}

const ReadingSettingsContext = createContext<SettingsContextValue | null>(null);

export function ReadingSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<ReadingSettings>(() => loadSettings());

  useEffect(() => {
    saveSettings(settings);
    applySettingsToDocument(settings);
    document.documentElement.dir = settings.uiLang === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = settings.uiLang;
  }, [settings]);

  const updateSettings = (patch: Partial<ReadingSettings>) => {
    setSettings((prev) => sanitizeSettings({ ...prev, ...patch }));
  };

  const resetSettings = () => {
    setSettings((prev) => sanitizeSettings({ ...DEFAULT_SETTINGS, uiLang: prev.uiLang }));
  };

  return (
    <ReadingSettingsContext.Provider value={{ settings, updateSettings, resetSettings }}>
      {children}
    </ReadingSettingsContext.Provider>
  );
}

export function useReadingSettings(): SettingsContextValue {
  const ctx = useContext(ReadingSettingsContext);
  if (!ctx) {
    throw new Error("useReadingSettings must be used inside ReadingSettingsProvider");
  }
  return ctx;
}
