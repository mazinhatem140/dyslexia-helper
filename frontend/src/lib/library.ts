import { detectLanguage, type DetectedLanguage } from "./language";

export interface SavedDocument {
  id: string;
  title: string;
  text: string;
  language: DetectedLanguage;
  lastSentenceIndex: number;
  updatedAt: string;
}

export interface ActivityStats {
  totalSecondsRead: number;
  documentsFinished: number;
  sessionsCount: number;
  lastActiveAt: string | null;
}

export const LIBRARY_STORAGE_KEY = "readassist.library.v1";
export const STATS_STORAGE_KEY = "readassist.stats.v1";

export function loadLibrary(): SavedDocument[] {
  try {
    const raw = window.localStorage.getItem(LIBRARY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedDocument =>
        Boolean(item) && typeof item.id === "string" && typeof item.text === "string"
    );
  } catch {
    return [];
  }
}

export function saveLibrary(docs: SavedDocument[]): void {
  try {
    window.localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(docs));
  } catch {
    // Ignore quota errors
  }
}

export function upsertDocument(input: {
  id: string;
  title: string;
  text: string;
  lastSentenceIndex: number;
}): SavedDocument[] {
  const existing = loadLibrary();
  const doc: SavedDocument = {
    id: input.id,
    title: input.title.trim() || "Untitled",
    text: input.text,
    language: detectLanguage(input.text),
    lastSentenceIndex: Math.max(0, input.lastSentenceIndex),
    updatedAt: new Date().toISOString(),
  };
  const next = [doc, ...existing.filter((item) => item.id !== doc.id)].slice(0, 50);
  saveLibrary(next);
  return next;
}

export function deleteDocument(id: string): SavedDocument[] {
  const next = loadLibrary().filter((item) => item.id !== id);
  saveLibrary(next);
  return next;
}

export function loadStats(): ActivityStats {
  try {
    const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) {
      return { totalSecondsRead: 0, documentsFinished: 0, sessionsCount: 0, lastActiveAt: null };
    }
    const parsed = JSON.parse(raw) as Partial<ActivityStats>;
    return {
      totalSecondsRead: Math.max(0, Number(parsed.totalSecondsRead) || 0),
      documentsFinished: Math.max(0, Number(parsed.documentsFinished) || 0),
      sessionsCount: Math.max(0, Number(parsed.sessionsCount) || 0),
      lastActiveAt: typeof parsed.lastActiveAt === "string" ? parsed.lastActiveAt : null,
    };
  } catch {
    return { totalSecondsRead: 0, documentsFinished: 0, sessionsCount: 0, lastActiveAt: null };
  }
}

export function recordReadingActivity(deltaSeconds: number, finishedDoc = false): ActivityStats {
  const current = loadStats();
  const next: ActivityStats = {
    totalSecondsRead: current.totalSecondsRead + Math.max(0, Math.round(deltaSeconds)),
    documentsFinished: current.documentsFinished + (finishedDoc ? 1 : 0),
    sessionsCount: current.sessionsCount + (deltaSeconds > 0 ? 1 : 0),
    lastActiveAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage issues
  }
  return next;
}

export function clearAllUserData(): void {
  try {
    window.localStorage.removeItem(LIBRARY_STORAGE_KEY);
    window.localStorage.removeItem(STATS_STORAGE_KEY);
  } catch {
    // Ignore storage issues
  }
}

export function exportUserDataJson(settings: unknown): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      settings,
      library: loadLibrary(),
      stats: loadStats(),
    },
    null,
    2
  );
}
