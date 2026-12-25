import type { DetectedLanguage } from "./language";

export interface CurrentDocument {
  id: string;
  title: string;
  text: string;
  langOverride: DetectedLanguage | "auto";
  sentenceIndex: number;
}

const CURRENT_DOC_KEY = "readassist.current_doc.v1";

export const SAMPLE_TEXTS = {
  en: {
    title: "How Plants Make Food",
    text: "Plants make their own food through a process called photosynthesis. Green leaves use sunlight, water from the soil, and air to create sugar for energy. When we listen while reading, comprehension often feels calmer and easier.",
  },
  ar: {
    title: "كيف تصنع النباتات غذاءها",
    text: "تصنع النباتات غذاءها بنفسها من خلال عملية البناء الضوئي. تستخدم الأوراق الخضراء ضوء الشمس والماء والهواء لإنتاج الطاقة. يساعد الاستماع مع القراءة على فهم المعلومات بوضوح وهدوء.",
  },
  mixed: {
    title: "Bilingual Science Note",
    text: "درسنا photosynthesis اليوم في الفصل.\nPlants capture sunlight using green chlorophyll inside their leaves.\nثم تتحول هذه الطاقة إلى غذاء يساعد النبات على النمو.",
  },
} as const;

export function loadCurrentDocument(): CurrentDocument | null {
  try {
    const raw = window.sessionStorage.getItem(CURRENT_DOC_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CurrentDocument>;
    if (typeof parsed.text !== "string" || !parsed.text.trim()) return null;
    return {
      id: typeof parsed.id === "string" && parsed.id ? parsed.id : `doc-${Date.now()}`,
      title: typeof parsed.title === "string" && parsed.title ? parsed.title : "Untitled reading",
      text: parsed.text,
      langOverride:
        parsed.langOverride === "ar" ||
        parsed.langOverride === "en" ||
        parsed.langOverride === "mixed"
          ? parsed.langOverride
          : "auto",
      sentenceIndex:
        typeof parsed.sentenceIndex === "number" && parsed.sentenceIndex >= 0
          ? Math.floor(parsed.sentenceIndex)
          : 0,
    };
  } catch {
    return null;
  }
}

export function saveCurrentDocument(doc: CurrentDocument): void {
  try {
    window.sessionStorage.setItem(CURRENT_DOC_KEY, JSON.stringify(doc));
  } catch {
    // Ignore storage issues
  }
}
