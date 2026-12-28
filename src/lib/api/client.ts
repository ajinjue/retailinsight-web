// The only place that calls the backend API.
import { SESSION_UNAUTHORIZED_EVENT } from "@/lib/guest-session";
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
export type SwitchVersionRequest = Schemas["SwitchVersionRequest"];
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
export type ConversationResponse = Schemas["ConversationResponse"];
export type CreateConversationRequest = Schemas["CreateConversationRequest"];
export type AskRequest = Schemas["AskRequest"];
export type QuestionResponse = Schemas["QuestionResponse"];
export type FeedbackRequest = Schemas["FeedbackRequest"];
export type FeedbackResponse = Schemas["FeedbackResponse"];
export type SuggestionsResponse = Schemas["SuggestionsResponse"];
export type SuggestedStep = Schemas["SuggestedStep"];
export type MergeSuggestion = Schemas["MergeSuggestion"];
export type PrepareRequest = Schemas["PrepareRequest"];
export type PreparePreviewResponse = Schemas["PreparePreviewResponse"];
export type StepEffect = Schemas["StepEffect"];
export type ExampleRow = Schemas["ExampleRow"];
export type TypeChange = Schemas["TypeChange"];
export type PrepareApplyResponse = Schemas["PrepareApplyResponse"];
export type MergeCategoryVariants = Schemas["MergeCategoryVariants"];
export type TrimAndNormaliseText = Schemas["TrimAndNormaliseText"];
export type ConvertToNumeric = Schemas["ConvertToNumeric"];
export type RemoveExactDuplicates = Schemas["RemoveExactDuplicates"];
export type CategoryMerge = Schemas["CategoryMerge"];
export type FillMissing = Schemas["FillMissing"];
export type DropRowsWithMissing = Schemas["DropRowsWithMissing"];
export type ParseDates = Schemas["ParseDates"];
export type FillCounts = Schemas["FillCounts"];
export type FillOption = Schemas["FillOption"];
export type DropCounts = Schemas["DropCounts"];
export type DateCounts = Schemas["DateCounts"];
export type DateReading = Schemas["DateReading"];
export type AddDateParts = Schemas["AddDateParts"];
export type AddCalendarFeatures = Schemas["AddCalendarFeatures"];
export type AddedColumn = Schemas["AddedColumn"];
export type CalendarCounts = Schemas["CalendarCounts"];
export type HolidayDay = Schemas["HolidayDay"];
export type HolidayChange = Schemas["HolidayChange"];
export type DerivedRefresh = Schemas["DerivedRefresh"];
export type Blocked = Schemas["Blocked"];
export type AddNetSales = Schemas["AddNetSales"];
export type AddGrossMargin = Schemas["AddGrossMargin"];
export type AddUnitPrice = Schemas["AddUnitPrice"];
export type AddValueBands = Schemas["AddValueBands"];
export type MoneyCounts = Schemas["MoneyCounts"];
export type InputCount = Schemas["InputCount"];
export type BandCounts = Schemas["BandCounts"];
export type BandRows = Schemas["BandRows"];
export type StepChoice = Schemas["StepChoice"];
export type StepRequirement = Schemas["StepRequirement"];
export type CreateInsightRequest = Schemas["CreateInsightRequest"];
export type InsightResponse = Schemas["InsightResponse"];
export type UpdateInsightRequest = Schemas["UpdateInsightRequest"];
export type StreamEvent = Schemas["StreamEventDoc"];
export type AnalysisStage = Schemas["StageEvent"]["stage"];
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
    if (code === "unauthorized" && typeof window !== "undefined") window.dispatchEvent(new Event(SESSION_UNAUTHORIZED_EVENT));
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

export async function apiRequest<T>(path: string, init: RequestInit = {}, auth = true, timeoutMs = TIMEOUT_MS, onStatus?: (status: number) => void): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body !== undefined && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  if (auth) headers.set("Authorization", `Bearer ${await accessToken()}`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const start = Date.now();
  inFlight.add(start);
  try {
    let res: Response;
    try {
      res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers, signal: controller.signal });
    } catch {
      throw new ApiError("network_error", "Network failure or timeout.", 0);
    }
    if (!res.ok) throw await parseError(res);
    onStatus?.(res.status);
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
    inFlight.delete(start);
  }
}

/** Incremental SSE parser: network chunks need not align with events or lines. */
export class QuestionStreamParser {
  private buffer = "";

  push(chunk: string): StreamEvent[] {
    this.buffer += chunk.replace(/^\uFEFF/, "");
    const events: StreamEvent[] = [];
    let boundary = this.findBoundary();
    while (boundary) {
      const block = this.buffer.slice(0, boundary.index);
      this.buffer = this.buffer.slice(boundary.index + boundary.length);
      const event = parseEventBlock(block);
      if (event) events.push(event);
      boundary = this.findBoundary();
    }
    return events;
  }

  finish(): StreamEvent[] {
    if (!this.buffer.trim()) return [];
    const event = parseEventBlock(this.buffer);
    this.buffer = "";
    return event ? [event] : [];
  }

  private findBoundary(): { index: number; length: number } | null {
    const match = /\r?\n\r?\n/.exec(this.buffer);
    return match && match.index !== undefined ? { index: match.index, length: match[0].length } : null;
  }
}

function parseEventBlock(block: string): StreamEvent | null {
  const data = block.split(/\r?\n/)
    .filter((line) => !line.startsWith(":") && line.startsWith("data:"))
    .map((line) => line.slice(5).trimStart())
    .join("\n");
  if (!data) return null;
  const event = JSON.parse(data) as StreamEvent;
  if (!event || typeof event !== "object" || !("event" in event)) throw new Error("Invalid stream event.");
  return event;
}

function streamEventError(event: Extract<StreamEvent, { event: "error" }>): ApiError {
  const detail = event.error;
  return new ApiError(detail.code, detail.message, 200, detail.request_id || null, detail.retry_after ?? null);
}

async function accessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new ApiError("unauthorized", "No active session.", 401);
  return token;
}

export async function askQuestionStream(
  conversationId: string,
  request: AskRequest,
  onStage: (stage: AnalysisStage) => void,
): Promise<QuestionResponse> {
  const headers = new Headers({ Accept: "text/event-stream", "Content-Type": "application/json" });
  headers.set("Authorization", `Bearer ${await accessToken()}`);
  const controller = new AbortController();
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/api/conversations/${encodeURIComponent(conversationId)}/messages/stream`, {
      method: "POST",
      headers,
      body: JSON.stringify(request),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError("network_error", "The stream could not start.", 0);
  }
  if (!res.ok) throw await parseError(res);
  if (!res.body) throw new ApiError("stream_interrupted", "The response stream is unavailable.", 0);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const parser = new QuestionStreamParser();
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  const resetIdleTimer = () => {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => controller.abort(), 30_000);
  };
  const consume = (events: StreamEvent[]): QuestionResponse | null => {
    for (const event of events) {
      if (event.event === "stage") onStage(event.stage);
      else if (event.event === "error") throw streamEventError(event);
      else return event.data;
    }
    return null;
  };

  resetIdleTimer();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      resetIdleTimer();
      const result = consume(parser.push(decoder.decode(value, { stream: true })));
      if (result) {
        await reader.cancel().catch(() => undefined);
        return result;
      }
    }
    const result = consume(parser.push(decoder.decode()).concat(parser.finish()));
    if (result) return result;
    throw new ApiError("stream_interrupted", "The answer stream ended before its result.", 0);
  } catch (error) {
    if (error instanceof ApiError && !["network_error", "stream_interrupted"].includes(error.code)) throw error;
    throw new ApiError("stream_interrupted", "The answer stream was interrupted.", 0);
  } finally {
    clearTimeout(idleTimer);
  }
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

export interface CsvExport {
  blob: Blob;
  filename: string;
  rowsShown: number | null;
  rowsTotal: number | null;
}

function headerNumber(res: Response, name: string): number | null {
  const raw = res.headers.get(name);
  if (raw === null || raw.trim() === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

/** Downloads the CSV the API built for an answer; the browser never builds or changes it. */
async function exportCsv(runId: string): Promise<CsvExport> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const token = await accessToken();
    let res: Response;
    try {
      res = await fetch(`${API_BASE_URL}/api/runs/${encodeURIComponent(runId)}/export.csv`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      });
    } catch {
      throw new ApiError("network_error", "Network failure or timeout.", 0);
    }
    if (!res.ok) throw await parseError(res);
    let blob: Blob;
    try {
      blob = await res.blob();
    } catch {
      throw new ApiError("network_error", "Network failure or timeout.", 0);
    }
    const disposition = res.headers.get("Content-Disposition") ?? "";
    const filename = /filename="([^"]+)"/i.exec(disposition)?.[1] ?? "retailinsight-export.csv";
    return { blob, filename, rowsShown: headerNumber(res, "X-Rows-Shown"), rowsTotal: headerNumber(res, "X-Rows-Total") };
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  createInsight: async (request: CreateInsightRequest) => {
    let status = 201;
    const insight = await apiRequest<InsightResponse>("/api/insights", { method: "POST", body: JSON.stringify(request) }, true, TIMEOUT_MS, (value) => { status = value; });
    return { insight, status };
  },
  updateInsight: (id: string, request: UpdateInsightRequest) =>
    apiRequest<InsightResponse>(`/api/insights/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(request) }),
  deleteInsight: (id: string) => apiRequest<void>(`/api/insights/${encodeURIComponent(id)}`, { method: "DELETE" }),
  me: () => apiRequest<MeResponse>("/api/me"),
  createConversation: (request: CreateConversationRequest) =>
    apiRequest<ConversationResponse>("/api/conversations", { method: "POST", body: JSON.stringify(request) }),
  renameConversation: (conversationId: string, title: string) =>
    apiRequest<ConversationResponse>(`/api/conversations/${encodeURIComponent(conversationId)}`, {
      method: "PATCH",
      body: JSON.stringify({ title }),
    }),
  deleteConversation: (conversationId: string) =>
    apiRequest<void>(`/api/conversations/${encodeURIComponent(conversationId)}`, { method: "DELETE" }),
  askQuestion: (conversationId: string, request: AskRequest) =>
    apiRequest<QuestionResponse>(`/api/conversations/${encodeURIComponent(conversationId)}/messages`, {
      method: "POST",
      body: JSON.stringify(request),
    }, true, 120_000),
  askQuestionStream,
  rateAnswer: (runId: string, request: FeedbackRequest) =>
    apiRequest<FeedbackResponse>(`/api/runs/${encodeURIComponent(runId)}/feedback`, {
      method: "PUT",
      body: JSON.stringify(request),
    }),
  removeRating: (runId: string) =>
    apiRequest<void>(`/api/runs/${encodeURIComponent(runId)}/feedback`, { method: "DELETE" }),
  exportCsv,
  uploadDataset: (file: File) => {
    const body = new FormData();
    body.append("file", file);
    return apiRequest<DatasetUploadResponse>("/api/datasets", { method: "POST", body });
  },
  deleteDataset: (datasetId: string) =>
    apiRequest<void>(`/api/datasets/${encodeURIComponent(datasetId)}`, { method: "DELETE" }),
  switchVersion: (datasetId: string, request: SwitchVersionRequest) =>
    apiRequest<ProfileResponse>(`/api/datasets/${encodeURIComponent(datasetId)}`, {
      method: "PATCH", body: JSON.stringify(request),
    }),
  updateColumns: (datasetId: string, update: ColumnsUpdateRequest) =>
    apiRequest<ColumnsUpdateResponse>(`/api/datasets/${encodeURIComponent(datasetId)}/columns`, {
      method: "PATCH",
      body: JSON.stringify(update),
    }),
  datasetPreview: (datasetId: string) =>
    apiRequest<PreviewResponse>(`/api/datasets/${encodeURIComponent(datasetId)}/preview`),
  datasetProfile: (datasetId: string) =>
    apiRequest<ProfileResponse>(`/api/datasets/${encodeURIComponent(datasetId)}/profile`),
  prepareSuggestions: (datasetId: string) =>
    apiRequest<SuggestionsResponse>(`/api/datasets/${encodeURIComponent(datasetId)}/prepare/suggestions`),
  preparePreview: (datasetId: string, request: PrepareRequest) =>
    apiRequest<PreparePreviewResponse>(`/api/datasets/${encodeURIComponent(datasetId)}/prepare/preview`, {
      method: "POST",
      body: JSON.stringify(request),
    }, true, 60_000),
  prepareApply: (datasetId: string, request: PrepareRequest) =>
    apiRequest<PrepareApplyResponse>(`/api/datasets/${encodeURIComponent(datasetId)}/prepare/apply`, {
      method: "POST",
      body: JSON.stringify(request),
    }, true, 60_000),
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
