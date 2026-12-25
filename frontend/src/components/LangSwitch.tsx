import { useReadingSettings } from "../hooks/useReadingSettings";

export function LangSwitch() {
  const { settings, updateSettings } = useReadingSettings();
  const isArabic = settings.uiLang === "ar";

  return (
    <button
      type="button"
      className="btn btn-secondary"
      onClick={() => updateSettings({ uiLang: isArabic ? "en" : "ar" })}
      aria-label={isArabic ? "Switch interface to English" : "التبديل إلى الواجهة العربية"}
    >
      {isArabic ? "English" : "العربية"}
    </button>
  );
}
