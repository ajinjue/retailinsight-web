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
export type DatasetColumn = Schemas["DatasetColumn"];
export type ColumnProfile = Schemas["ColumnProfile"];
export type ColumnUpdate = Schemas["ColumnUpdate"];
export type QualityWarning = Schemas["QualityWarning"];
export type AnalyzeRequest = Schemas["AnalyzeRequest"];
export type AnalyzeResponse = Schemas["AnalyzeResponse"];
export type ResultDisplay = Schemas["ResultDisplay"];
export type PresentedChartSpec = Schemas["PresentedChartSpec"];
export type HealthResponse = Schemas["HealthResponse"];
export type DatabaseHealthResponse = Schemas["DatabaseHealthResponse"];
export type ColumnRole = NonNullable<DatasetColumn["suggested_role"]>;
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
  return errorFromBody(res.status, await res.text().catch(() => ""));
}

function errorFromBody(status: number, text: string): ApiError {
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  const e = (body as Partial<ErrorResponse> | null)?.error as Record<string, unknown> | undefined;
  const str = (v: unknown) => (typeof v === "string" ? v : null);
  const code = str(e?.["code"]) ?? (status === 401 ? "unauthorized" : status >= 500 ? "internal_error" : "unknown_error");
  const retry = e?.["retry_after"];
  return new ApiError(
    code,
    str(e?.["message"]) ?? `Request failed (${status}).`,
    status,
    str(e?.["request_id"]),
    typeof retry === "number" ? retry : null,
  );
}

export async function apiRequest<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body !== undefined && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  if (auth) headers.set("Authorization", `Bearer ${await accessToken()}`);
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

async function accessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new ApiError("unauthorized", "No active session.", 401);
  return token;
}

/** Multipart upload via XMLHttpRequest so upload progress (0–1) can be reported. */
export async function uploadDatasetWithProgress(file: File, onProgress: (fraction: number) => void): Promise<DatasetUploadResponse> {
  const token = await accessToken();
  const body = new FormData();
  body.append("file", file);
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE_URL}/api/datasets`);
    xhr.setRequestHeader("Accept", "application/json");
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.timeout = 180_000;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress(e.loaded / e.total);
    };
    xhr.upload.onload = () => onProgress(1);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as DatasetUploadResponse);
        } catch {
          reject(new ApiError("internal_error", "The server sent an unreadable response.", xhr.status));
        }
      } else reject(errorFromBody(xhr.status, xhr.responseText));
    };
    const fail = () => reject(new ApiError("network_error", "Network failure or timeout.", 0));
    xhr.onerror = fail;
    xhr.ontimeout = fail;
    xhr.send(body);
  });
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
  analyzeDataset: (datasetId: string, request: AnalyzeRequest) =>
    apiRequest<AnalyzeResponse>(`/api/datasets/${encodeURIComponent(datasetId)}/analyze`, {
      method: "POST",
      body: JSON.stringify(request),
    }),
  /** Wake the backend; errors ignored. */
  wake: () => {
    void apiRequest<unknown>("/health", {}, false).catch(() => undefined);
  },
};
