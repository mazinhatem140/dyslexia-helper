import type { ActivityStats, SavedDocument } from "./library";

export interface ApiErrorPayload {
  code: string;
  message_en: string;
  message_ar: string;
}

export class ApiClientError extends Error {
  readonly code: string;
  readonly messageEn: string;
  readonly messageAr: string;
  readonly status: number;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message_en);
    this.status = status;
    this.code = payload.code;
    this.messageEn = payload.message_en;
    this.messageAr = payload.message_ar;
  }
}

export interface HealthResponse {
  status: string;
  version: string;
  services: {
    tts_cloud_configured: boolean;
    ai_cloud_configured: boolean;
    ai_local_ready: boolean;
  };
}

export interface TTSTiming {
  text_offset: number;
  word_length: number;
  audio_offset_ms: number;
}

export interface TTSResponse {
  voice: string;
  content_type: string;
  audio_base64: string;
  timings: TTSTiming[];
  cached: boolean;
}

export interface VoiceOption {
  id: string;
  lang: "ar" | "en";
  label_en: string;
  label_ar: string;
  gender: "female" | "male";
  region: string;
}

export interface SafetyWarning {
  domain: "medical" | "legal" | "financial";
  message_en: string;
  message_ar: string;
}

export interface ExplainResponse {
  word: string;
  lang: "ar" | "en";
  definition: string;
  example: string;
  source: "local" | "cloud";
  label_en: string;
  label_ar: string;
}

export interface SimplifyResponse {
  original: string;
  simplified: string;
  lang: "ar" | "en";
  source: "local" | "cloud";
  label_en: string;
  label_ar: string;
  safety_warning: SafetyWarning | null;
}

export interface SummarizeResponse {
  bullets: string[];
  lang: "ar" | "en";
  source: "local" | "cloud";
  label_en: string;
  label_ar: string;
  safety_warning: SafetyWarning | null;
}

export interface TashkeelResponse {
  plain: string;
  diacritized: string;
  offset_map_length: number;
  label_en: string;
  label_ar: string;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  age_confirmed: boolean;
  cloud_consent: boolean;
  settings: Record<string, unknown>;
  created_at: string;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
}

const AUTH_TOKEN_KEY = "readassist.auth_token.v1";

export function getAuthToken(): string | null {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Ignore storage issues
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((init?.headers as Record<string, string>) ?? {}),
  };
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(path, {
    ...init,
    headers,
  });

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const err = body?.error as ApiErrorPayload | undefined;
    throw new ApiClientError(
      response.status,
      err ?? {
        code: `HTTP_${response.status}`,
        message_en: "Request failed.",
        message_ar: "تعذّر إتمام الطلب.",
      }
    );
  }
  return body as T;
}

export const api = {
  health: () => requestJson<HealthResponse>("/api/v1/health"),
  voices: () => requestJson<{ voices: VoiceOption[] }>("/api/v1/tts/voices"),
  synthesize: (payload: { text: string; lang: "ar" | "en"; voice?: string }) =>
    requestJson<TTSResponse>("/api/v1/tts", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  explainWord: (payload: { word: string; context: string; lang?: "ar" | "en"; consent?: boolean }) =>
    requestJson<ExplainResponse>("/api/v1/ai/explain", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  simplify: (payload: { text: string; lang?: "ar" | "en"; consent?: boolean }) =>
    requestJson<SimplifyResponse>("/api/v1/ai/simplify", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  summarize: (payload: { text: string; lang?: "ar" | "en"; consent?: boolean }) =>
    requestJson<SummarizeResponse>("/api/v1/ai/summarize", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  tashkeel: (payload: { text: string }) =>
    requestJson<TashkeelResponse>("/api/v1/ai/tashkeel", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  feedback: (payload: {
    feature: "explain" | "simplify" | "summarize" | "tashkeel";
    rating: "up" | "down";
    source: "local" | "cloud";
  }) =>
    requestJson<{ recorded: boolean; total_feedback: number }>("/api/v1/ai/feedback", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  register: (payload: {
    email: string;
    password: string;
    name: string;
    age_confirmed: boolean;
  }) =>
    requestJson<AuthResponse>("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    requestJson<AuthResponse>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  me: () => requestJson<{ user: UserProfile }>("/api/v1/auth/me"),
  updateAccountSettings: (payload: { settings: Record<string, unknown>; cloud_consent?: boolean }) =>
    requestJson<{ user: UserProfile }>("/api/v1/auth/settings", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  exportAccount: () =>
    requestJson<{ user: UserProfile; library: SavedDocument[]; stats: ActivityStats }>(
      "/api/v1/auth/export"
    ),
  deleteAccount: () => requestJson<{ deleted: boolean }>("/api/v1/auth/me", { method: "DELETE" }),

  listRemoteLibrary: () => requestJson<{ documents: SavedDocument[] }>("/api/v1/library"),
  saveRemoteDocument: (
    docId: string,
    payload: { title: string; text: string; last_sentence_index: number; consent: boolean }
  ) =>
    requestJson<{ document: SavedDocument }>(`/api/v1/library/${encodeURIComponent(docId)}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  deleteRemoteDocument: (docId: string) =>
    requestJson<{ deleted: boolean }>(`/api/v1/library/${encodeURIComponent(docId)}`, {
      method: "DELETE",
    }),

  getRemoteStats: () => requestJson<{ stats: ActivityStats }>("/api/v1/stats"),
  recordRemoteActivity: (payload: { delta_seconds: number; finished_doc: boolean }) =>
    requestJson<{ stats: ActivityStats }>("/api/v1/stats/activity", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
