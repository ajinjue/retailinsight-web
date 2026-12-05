// The only place that calls the backend API.
import { API_BASE_URL } from "@/lib/config";
import { supabase } from "@/lib/supabase";
import type { components } from "@/lib/api/types";

type Schemas = components["schemas"];
export type MeResponse = Schemas["MeResponse"];
export type DatasetUploadResponse = Schemas["DatasetUploadResponse"];
export type ColumnsUpdateRequest = Schemas["ColumnsUpdateRequest"];
export type ColumnsUpdateResponse = Schemas["ColumnsUpdateResponse"];
export type PreviewResponse = Schemas["PreviewResponse"];
export type ProfileResponse = Schemas["ProfileResponse"];
type ErrorResponse = components["schemas"]["ErrorResponse"];

const TIMEOUT_MS = 60_000;
const SLOW_MS = 3_000;

export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number,
    public requestId: string | null = null,
    public retryAfter: number | null = null,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const inFlight = new Set<number>();

/** True while any request has been waiting longer than 3 seconds. */
export function isSlow(now = Date.now()): boolean {
  for (const start of inFlight) if (now - start > SLOW_MS) return true;
  return false;
}

async function parseError(res: Response): Promise<ApiError> {
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  const e = (body as Partial<ErrorResponse> | null)?.error as Record<string, unknown> | undefined;
  const str = (v: unknown) => (typeof v === "string" ? v : null);
  const code = str(e?.["code"]) ?? (res.status === 401 ? "unauthorized" : res.status >= 500 ? "internal_error" : "unknown_error");
  const retry = e?.["retry_after"];
  return new ApiError(
    code,
    str(e?.["message"]) ?? `Request failed (${res.status}).`,
    res.status,
    str(e?.["request_id"]),
    typeof retry === "number" ? retry : null,
  );
}

export async function apiRequest<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body !== undefined && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  if (auth) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new ApiError("unauthorized", "No active session.", 401);
    headers.set("Authorization", `Bearer ${token}`);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const start = Date.now();
  inFlight.add(start);
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers, signal: controller.signal });
  } catch {
    throw new ApiError("network_error", "Network failure or timeout.", 0);
  } finally {
    clearTimeout(timer);
    inFlight.delete(start);
  }
  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  me: () => apiRequest<MeResponse>("/api/me"),
  uploadDataset: (file: File) => {
    const body = new FormData();
    body.append("file", file);
    return apiRequest<DatasetUploadResponse>("/api/datasets", { method: "POST", body });
  },
  deleteDataset: (datasetId: string) =>
    apiRequest<void>(`/api/datasets/${encodeURIComponent(datasetId)}`, { method: "DELETE" }),
  updateColumns: (datasetId: string, update: ColumnsUpdateRequest) =>
    apiRequest<ColumnsUpdateResponse>(`/api/datasets/${encodeURIComponent(datasetId)}/columns`, {
      method: "PATCH",
      body: JSON.stringify(update),
    }),
  datasetPreview: (datasetId: string) =>
    apiRequest<PreviewResponse>(`/api/datasets/${encodeURIComponent(datasetId)}/preview`),
  datasetProfile: (datasetId: string) =>
    apiRequest<ProfileResponse>(`/api/datasets/${encodeURIComponent(datasetId)}/profile`),
  /** Wake the backend; errors ignored. */
  wake: () => {
    void apiRequest<unknown>("/health", {}, false).catch(() => undefined);
  },
};
