import { getToken, setToken, clearToken } from "./auth";

/** Non-2xx API response (excluding 401, which throws {@link Error} with message "Unauthorized"). */
export class ApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string) {
    super(`API error ${status}: ${body}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

let refreshInFlight: Promise<boolean> | null = null;

function shouldSkipRefreshRetry(path: string): boolean {
  return (
    path.startsWith("/auth/refresh") ||
    path.startsWith("/auth/login") ||
    path.startsWith("/auth/register") ||
    path.startsWith("/auth/exchange")
  );
}

/** Uses httpOnly refresh cookie; sets access token in localStorage when successful. */
export async function refreshAccessToken(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const res = await fetch("/auth/refresh", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { access_token?: string };
      if (data.access_token) {
        setToken(data.access_token);
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export async function logoutApi(): Promise<void> {
  const token = getToken();
  try {
    if (token) {
      await fetch("/auth/logout", {
        method: "POST",
        credentials: "include",
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  } finally {
    clearToken();
    clearTtsVoicesCache();
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  isRetryAfterRefresh = false
): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: "include",
  });

  if (response.status === 401) {
    if (!isRetryAfterRefresh && !shouldSkipRefreshRetry(path)) {
      const ok = await refreshAccessToken();
      if (ok) {
        return apiFetch<T>(path, options, true);
      }
    }
    clearToken();
    clearTtsVoicesCache();
    window.location.href = "/login";
    throw new Error("Unauthorized");
  }

  if (!response.ok) {
    const errorBody = await response.text();
    throw new ApiError(response.status, errorBody);
  }

  if (response.status === 204) return undefined as T;
  return response.json();
}

// --- Scan job types (discriminated by mode) ---

export interface ScanResultItem {
  id: string;
  gmail_message_id: string;
  sender_email: string;
  sender_name: string | null;
  subject: string | null;
  received_at: string;
  already_processed: boolean;
}

export interface FindSenderCandidateItem {
  id: string;
  sender_email: string;
  sender_name: string | null;
  confidence: "high" | "medium";
  tier: 1 | 2 | 3;
  score: number;
  sample_subjects: string[];
  email_count: number;
  action: "added" | "ignored" | null;
}

export interface KnownSendersScanJobResponse {
  mode: "known_senders";
  id: string;
  status: "running" | "complete" | "failed";
  days: number;
  started_at: string;
  completed_at: string | null;
  results: ScanResultItem[];
  error_message: string | null;
}

export interface FindSendersScanJobResponse {
  mode: "find_senders";
  id: string;
  status: "running" | "complete" | "failed";
  days: number;
  started_at: string;
  completed_at: string | null;
  senders: FindSenderCandidateItem[];
  total_senders_found: number;
  llm_calls_made: number;
  error_message: string | null;
}

export type ScanJobResponse = KnownSendersScanJobResponse | FindSendersScanJobResponse;

export type ScanMode = "known_senders" | "find_senders";

export function startScan(opts: { days: number; mode?: ScanMode }) {
  const { days, mode = "known_senders" } = opts;
  return apiFetch<{ job_id: string }>("/newsletters/scan", {
    method: "POST",
    body: JSON.stringify({ days, mode }),
  });
}

export function getScan(jobId: string) {
  return apiFetch<ScanJobResponse>(`/newsletters/scan/${jobId}`);
}

export function getLatestScan() {
  return apiFetch<ScanJobResponse | null>("/newsletters/scan/latest");
}

export function scanSenderCandidateAction(resultId: string, action: "add" | "ignore") {
  return apiFetch<FindSenderCandidateItem>(
    `/newsletters/scan/senders/${resultId}/action`,
    {
      method: "POST",
      body: JSON.stringify({ action }),
    }
  );
}

export function createEpisode(gmailMessageIds: string[]) {
  return apiFetch<{ episode_id: string; status: string }>("/episodes/create", {
    method: "POST",
    body: JSON.stringify({ gmail_message_ids: gmailMessageIds }),
  });
}

/** Re-run generation for a failed episode (summarization and/or TTS). */
export function retryEpisode(episodeId: string) {
  return apiFetch<{ episode_id: string; status: string }>(`/episodes/${episodeId}/retry`, {
    method: "POST",
  });
}

// --- TTS voice catalog (Mistral only when server uses Mistral TTS) ---

export interface TTSVoiceItem {
  id: string;
  name: string;
  sample_url: string;
  languages: string[] | null;
  gender: string | null;
  slug: string | null;
}

export interface TTSVoicesResponse {
  voice_selection_available: boolean;
  voices: TTSVoiceItem[];
}

export function getTtsVoices() {
  return apiFetch<TTSVoicesResponse>("/tts/voices");
}

/** In-memory cache for the voice catalog (large payloads); cleared on logout / new login. */
let _ttsVoicesCache: TTSVoicesResponse | null = null;

export async function getTtsVoicesCached(options?: { force?: boolean }): Promise<TTSVoicesResponse> {
  if (_ttsVoicesCache && !options?.force) {
    return _ttsVoicesCache;
  }
  const res = await getTtsVoices();
  _ttsVoicesCache = res;
  return res;
}

export function clearTtsVoicesCache(): void {
  _ttsVoicesCache = null;
}

export interface UserMe {
  id: string;
  email: string;
  display_name: string | null;
  gmail_connected: boolean;
  inbox_email: string | null;
  /** False for Google-only accounts until they set a password via `/auth/link/password`. */
  has_password: boolean;
  /** True when Google identity (OIDC sub) is linked. */
  has_google: boolean;
  mistral_tts_voice_id?: string | null;
  /** Server env default (MISTRAL_TTS_VOICE_ID); shown when user has no override */
  mistral_default_voice_id?: string | null;
}

/** Parses FastAPI-style `detail` from an {@link ApiError} body for display. */
export function apiErrorDetail(err: unknown, fallback: string): string {
  if (!(err instanceof ApiError)) {
    return err instanceof Error ? err.message : fallback;
  }
  try {
    const j = JSON.parse(err.body) as { detail?: unknown };
    const d = j.detail;
    if (typeof d === "string") return d;
    if (Array.isArray(d)) {
      const parts = d.map((x) =>
        typeof x === "object" && x !== null && "msg" in x
          ? String((x as { msg: unknown }).msg)
          : String(x)
      );
      if (parts.length) return parts.join(" ");
    }
  } catch {
    /* ignore */
  }
  return fallback;
}

export interface AuthCallbackBody {
  access_token: string;
  token_type?: string;
  refresh_token?: string | null;
}

async function postAuthJson(path: string, body: unknown): Promise<AuthCallbackBody> {
  const res = await fetch(path, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errorBody = await res.text();
    throw new ApiError(res.status, errorBody);
  }
  const data = (await res.json()) as AuthCallbackBody;
  if (data.access_token) {
    setToken(data.access_token);
    clearTtsVoicesCache();
  }
  return data;
}

export function registerWithPassword(body: {
  email: string;
  password: string;
  display_name?: string | null;
}) {
  return postAuthJson("/auth/register", body);
}

export function loginWithPassword(body: { email: string; password: string }) {
  return postAuthJson("/auth/login", body);
}

/** Set a password for Google-only accounts (must be signed in). */
export function linkPassword(body: { password: string; password_confirm: string }) {
  return apiFetch<UserMe>("/auth/link/password", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/** Starts Gmail OAuth (user must be signed in). Navigates away to Google. */
export async function startGmailConnect(): Promise<void> {
  const data = await apiFetch<{ authorization_url: string }>(
    "/auth/gmail/connect/start?redirect=web"
  );
  window.location.href = data.authorization_url;
}

export function patchUserMe(body: { mistral_tts_voice_id?: string | null }) {
  return apiFetch<UserMe>("/auth/me", {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

// --- Inbox types ---

export interface InboxEmail {
  id: string;
  source: string;
  subject: string | null;
  sender_email: string;
  received_at: string;
  is_whitelisted: boolean;
  processed: boolean;
}

export interface InboxEmailDetail extends InboxEmail {
  body_text: string;
  episode_id: string | null;
}

export interface InboxCount {
  total: number;
  unprocessed: number;
}

// --- Inbox API functions ---

export function getInboxEmails(limit = 50, offset = 0) {
  return apiFetch<InboxEmail[]>(`/inbox?limit=${limit}&offset=${offset}`);
}

export function getInboxCount() {
  return apiFetch<InboxCount>("/inbox/count");
}

export function getInboxEmail(id: string) {
  return apiFetch<InboxEmailDetail>(`/inbox/${id}`);
}
