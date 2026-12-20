import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const db = vi.hoisted(() => ({ in: vi.fn() }));
vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: { getSession: vi.fn(async () => ({ data: { session: { access_token: "tok" } } })) },
    from: vi.fn(() => ({ select: vi.fn(() => ({ in: db.in })) })),
  },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/download", () => ({ saveBlob: vi.fn() }));

import { toast } from "sonner";
import { AnswerRating } from "@/components/analyst/AnswerRating";
import { ExportCsvButton } from "@/components/analyst/ExportCsvButton";
import { ResultTable } from "@/components/analyst/ResultTable";
import { AnswerRatingsContext, useAnswerRatings, type AnswerRatingValue } from "@/hooks/use-answer-ratings";
import { api, ApiError } from "@/lib/api/client";
import { friendlyApiError } from "@/lib/api/errors";
import { saveBlob } from "@/lib/download";

const refresh = vi.fn(async () => undefined);
function renderRating(saved: AnswerRatingValue | null = null) {
  const ratings = new Map(saved ? [["run", saved]] : []);
  return render(<AnswerRatingsContext value={{ ratings, refresh }}><AnswerRating runId="run" /></AnswerRatingsContext>);
}
const up = () => screen.getByRole("button", { name: "Helpful" });
const down = () => screen.getByRole("button", { name: "Not helpful" });

beforeEach(() => { vi.restoreAllMocks(); vi.mocked(toast.error).mockClear(); vi.mocked(toast.success).mockClear(); refresh.mockClear(); });
afterEach(cleanup);

describe("answer rating", () => {
  it("rates at once, disables both thumbs while saving, then reloads the ratings", async () => {
    let finish: (value: { rating: 1; comment: null }) => void = () => undefined;
    const rate = vi.spyOn(api, "rateAnswer").mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    renderRating();
    expect(up()).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(up());
    expect(up()).toHaveAttribute("aria-pressed", "true");
    expect(up()).toBeDisabled();
    expect(down()).toBeDisabled();
    expect(rate).toHaveBeenCalledWith("run", { rating: 1, comment: null });
    await act(async () => { finish({ rating: 1, comment: null }); });
    await waitFor(() => expect(up()).not.toBeDisabled());
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Add a comment" })).toBeInTheDocument();
  });

  it("keeps the comment when switching from up to down", async () => {
    const rate = vi.spyOn(api, "rateAnswer").mockResolvedValue({ rating: -1, comment: "Clear chart" });
    renderRating({ rating: 1, comment: "Clear chart" });
    fireEvent.click(down());
    await waitFor(() => expect(down()).toHaveAttribute("aria-pressed", "true"));
    expect(rate).toHaveBeenCalledWith("run", { rating: -1, comment: "Clear chart" });
    expect(screen.getByText("Clear chart")).toBeInTheDocument();
  });

  it("removes the rating and its comment when the active thumb is clicked again", async () => {
    const remove = vi.spyOn(api, "removeRating").mockResolvedValue(undefined);
    renderRating({ rating: 1, comment: "Clear chart" });
    fireEvent.click(up());
    await waitFor(() => expect(up()).not.toBeDisabled());
    expect(remove).toHaveBeenCalledWith("run");
    expect(up()).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByText("Clear chart")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit comment" })).not.toBeInTheDocument();
  });

  it("puts the old rating back and explains when saving fails", async () => {
    vi.spyOn(api, "rateAnswer").mockRejectedValue(new ApiError("network_error", "x", 0));
    renderRating({ rating: 1, comment: null });
    fireEvent.click(down());
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("We couldn't save your rating. We couldn't reach the server. Check your connection and try again."));
    expect(up()).toHaveAttribute("aria-pressed", "true");
    expect(down()).toHaveAttribute("aria-pressed", "false");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("saves a trimmed comment with the current rating and shows it as plain text", async () => {
    const rate = vi.spyOn(api, "rateAnswer").mockResolvedValue({ rating: 1, comment: "<b>Great</b>" });
    const { container } = renderRating({ rating: 1, comment: null });
    fireEvent.click(screen.getByRole("button", { name: "Add a comment" }));
    const box = screen.getByRole("textbox", { name: "Comment" });
    expect(box).toHaveAttribute("maxlength", "500");
    expect(box).toHaveAttribute("placeholder", "What was good or missing? (optional)");
    fireEvent.change(box, { target: { value: "  <b>Great</b>  " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByText("<b>Great</b>")).toBeInTheDocument());
    expect(rate).toHaveBeenCalledWith("run", { rating: 1, comment: "<b>Great</b>" });
    expect(container.querySelector("b")).toBeNull();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit comment" })).toBeInTheDocument();
  });

  it("counts accents and emoji as one character and turns red at 500", () => {
    renderRating({ rating: 1, comment: null });
    fireEvent.click(screen.getByRole("button", { name: "Add a comment" }));
    const box = screen.getByRole("textbox", { name: "Comment" });
    fireEvent.change(box, { target: { value: "é😀" } });
    expect(screen.getByText("2/500")).toHaveClass("text-muted-foreground");
    fireEvent.change(box, { target: { value: "😀".repeat(500) } });
    expect(screen.getByText("500/500")).toHaveClass("text-destructive");
  });

  it("removes a comment by sending null and cancels without a call", async () => {
    const rate = vi.spyOn(api, "rateAnswer").mockResolvedValue({ rating: -1, comment: null });
    renderRating({ rating: -1, comment: "Too short" });
    fireEvent.click(screen.getByRole("button", { name: "Edit comment" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(rate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Edit comment" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove comment" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Add a comment" })).toBeInTheDocument());
    expect(rate).toHaveBeenCalledWith("run", { rating: -1, comment: null });
    expect(screen.queryByText("Too short")).not.toBeInTheDocument();
  });

  it("keeps the comment form open and shows the API message when a comment is refused", async () => {
    vi.spyOn(api, "rateAnswer").mockRejectedValue(new ApiError("invalid_parameters", "The comment is too long.", 422));
    renderRating({ rating: 1, comment: null });
    fireEvent.click(screen.getByRole("button", { name: "Add a comment" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Comment" }), { target: { value: "Hello" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("The comment is too long."));
    expect(screen.getByRole("textbox", { name: "Comment" })).toHaveValue("Hello");
  });
});

describe("reading saved ratings", () => {
  it("returns the user's ratings by run and skips the query with no answers", async () => {
    db.in.mockResolvedValue({ data: [{ analysis_run_id: "b", rating: -1, comment: "Hm" }, { analysis_run_id: "a", rating: 1, comment: null }], error: null });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const ids = ["b", "a"];
    const { result } = renderHook(() => useAnswerRatings(ids), { wrapper });
    await waitFor(() => expect(result.current.ratings.get("b")).toEqual({ rating: -1, comment: "Hm" }));
    expect(result.current.ratings.get("a")).toEqual({ rating: 1, comment: null });
    expect(db.in).toHaveBeenCalledWith("analysis_run_id", ["a", "b"]);
    expect(client.getQueryCache().find({ queryKey: ["answer-ratings", "a", "b"] })).toBeDefined();
    db.in.mockClear();
    const none: string[] = [];
    renderHook(() => useAnswerRatings(none), { wrapper });
    expect(db.in).not.toHaveBeenCalled();
  });
});

describe("Export CSV", () => {
  it("stays disabled with a reason when the answer has no table", () => {
    render(<ExportCsvButton runId="run" enabled={false} />);
    const button = screen.getByRole("button", { name: "Export CSV" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("title", "This answer has no table to export");
  });

  it("downloads the API's file and says when it holds more rows than shown", async () => {
    const blob = new Blob(["a,b"], { type: "text/csv" });
    const spy = vi.spyOn(api, "exportCsv").mockResolvedValue({ blob, filename: "sales.csv", rowsShown: 50, rowsTotal: 1200 });
    render(<ExportCsvButton runId="run" enabled />);
    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
    expect(screen.getByRole("button", { name: "Export CSV" })).toBeDisabled();
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("The CSV has all 1200 rows."));
    expect(spy).toHaveBeenCalledWith("run");
    expect(saveBlob).toHaveBeenCalledWith(blob, "sales.csv");
    expect(screen.getByRole("button", { name: "Export CSV" })).not.toBeDisabled();
    spy.mockResolvedValue({ blob, filename: "sales.csv", rowsShown: null, rowsTotal: 8 });
    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("CSV downloaded."));
  });

  it("shows the API's message when the data has changed and downloads nothing", async () => {
    const message = "This answer's data has changed since it was given. Ask the question again to export the full table.";
    vi.spyOn(api, "exportCsv").mockRejectedValue(new ApiError("export_changed", message, 409));
    vi.mocked(saveBlob).mockClear();
    render(<ExportCsvButton runId="run" enabled />);
    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
    expect(saveBlob).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(friendlyApiError(new ApiError("export_changed", message, 409)).message).toBe(message);
  });

  it("shows the API's own message when the export service is unavailable", async () => {
    const message = "Too many exports are being prepared. Please try again in a moment.";
    vi.spyOn(api, "exportCsv").mockRejectedValue(new ApiError("service_unavailable", message, 503));
    vi.mocked(saveBlob).mockClear();
    render(<ExportCsvButton runId="run" enabled />);
    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
    expect(saveBlob).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("reads the file name and row counts from the response headers", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("a,b\n1,2\n", {
      status: 200, headers: { "Content-Disposition": 'attachment; filename="sales-by-month.csv"', "X-Rows-Shown": "50", "X-Rows-Total": "1200" },
    }));
    const file = await api.exportCsv("run id");
    expect(String(fetchSpy.mock.calls[0]![0])).toMatch(/\/api\/runs\/run%20id\/export\.csv$/);
    expect((fetchSpy.mock.calls[0]![1]!.headers as Record<string, string>)["Authorization"]).toBe("Bearer tok");
    expect(file).toMatchObject({ filename: "sales-by-month.csv", rowsShown: 50, rowsTotal: 1200 });
    expect(file.blob.size).toBe(8);
    fetchSpy.mockResolvedValue(new Response("a", { status: 200 }));
    expect(await api.exportCsv("run")).toMatchObject({ filename: "retailinsight-export.csv", rowsShown: null, rowsTotal: null });
  });

  it("turns export failures into typed errors", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ error: { code: "export_changed", message: "Changed." } }), { status: 409 }));
    await expect(api.exportCsv("run")).rejects.toMatchObject({ code: "export_changed", message: "Changed.", status: 409 });
    fetchSpy.mockRejectedValue(new TypeError("fail"));
    await expect(api.exportCsv("run")).rejects.toMatchObject({ code: "network_error" });
  });

  it("tells the reader the export has every row, with counts in the result's locale", () => {
    render(<ResultTable table={{ columns: ["key"], rows: [["A"]] }} total={12345} locale="en-CA" />);
    expect(screen.getByText("Showing the first 1 of 12,345 rows. Export CSV to get all 12,345.")).toBeInTheDocument();
  });
});
