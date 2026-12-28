import { toast } from "sonner";
import { apiErrorToast } from "@/lib/api-error-toast";
import { useMemo, useState } from "react";
import type { PreparePreviewResponse, PrepareRequest, SuggestionsResponse } from "@/lib/api/client";
import { usePrepareApply, usePreparePreview, useReloadDataset } from "@/hooks/use-prepare";
import { buildRequest, canPreview, initialSelection, prepareFailure, setChoice, toggleMerge, toggleStep, type PrepareFailure, type Selection } from "@/lib/prepare";
import type { Choice, ConsentKey } from "@/lib/prepare-steps";

export interface ActiveFailure extends PrepareFailure {
  operation: "preview" | "apply";
  error?: unknown;
  retryAt: number | null;
}
interface Shown { source: SuggestionsResponse; request: PrepareRequest; data: PreparePreviewResponse }

/** Ticks, preview and apply for one set of suggestions; ticks and preview reset when the suggestions change. */
export function useCleanData(datasetId: string, suggestions: SuggestionsResponse) {
  const initial = useMemo(() => initialSelection(suggestions.steps), [suggestions]);
  const [picked, setPicked] = useState<{ source: SuggestionsResponse; selection: Selection } | null>(null);
  const [shown, setShown] = useState<Shown | null>(null);
  const [failure, setFailure] = useState<ActiveFailure | null>(null);
  const [acknowledged, setAcknowledged] = useState<ConsentKey[]>([]);
  const [appliedDerivedNotes, setAppliedDerivedNotes] = useState<string[]>([]);
  const preview = usePreparePreview(datasetId);
  const apply = usePrepareApply(datasetId);
  const reload = useReloadDataset(datasetId);
  const selection = picked?.source === suggestions ? picked.selection : initial;
  const current = shown?.source === suggestions ? shown : null;

  const clearPreview = () => { setShown(null); setAcknowledged([]); };
  const change = (next: Selection | null) => {
    setPicked(next ? { source: suggestions, selection: next } : null);
    setAppliedDerivedNotes([]);
    clearPreview();
    setFailure(null);
  };
  const fail = (error: unknown, operation: ActiveFailure["operation"]) => {
    const f = prepareFailure(error);
    apiErrorToast(error, f.message);
    setFailure({ ...f, error, operation, retryAt: f.retryAfter != null && f.retryAfter > 0 ? Date.now() + f.retryAfter * 1000 : null });
    if (f.clearPreview) clearPreview();
    if (f.reload === "suggestions") reload.suggestions();
    if (f.reload === "all") void reload.all();
  };
  const runPreview = () => {
    const request = buildRequest(suggestions, selection);
    if (request.steps.length === 0 || !canPreview(suggestions.steps, selection)) return;
    setFailure(null);
    preview.mutate(request, {
      onSuccess: (data) => { setShown({ source: suggestions, request, data }); setAcknowledged([]); },
      onError: (error) => fail(error, "preview"),
    });
  };
  const runApply = () => {
    if (!current) return;
    const kept = current.data.base_version_no;
    setFailure(null);
    apply.mutate(current.request, {
      onSuccess: (res) => {
        toast.success(`Version ${res.version_no} is now active. Version ${kept} is kept.`);
        setAppliedDerivedNotes(res.derived?.notes ?? []);
        clearPreview();
      },
      onError: (error) => fail(error, "apply"),
    });
  };

  return {
    selection,
    preview: current?.data ?? null,
    request: current?.request ?? null,
    appliedDerivedNotes,
    failure,
    canPreview: canPreview(suggestions.steps, selection),
    acknowledged: current !== null ? acknowledged : [],
    setAcknowledged: (key: ConsentKey, value: boolean) => setAcknowledged((a) => (value ? [...a.filter((k) => k !== key), key] : a.filter((k) => k !== key))),
    previewing: preview.isPending,
    applying: apply.isPending,
    setStep: (index: number, checked: boolean) => change(toggleStep(suggestions.steps, selection, index, checked)),
    setMerge: (index: number, mergeIndex: number, checked: boolean) => change(toggleMerge(selection, index, mergeIndex, checked)),
    setChoice: (index: number, patch: Partial<Choice>) => change(setChoice(suggestions.steps, selection, index, patch)),
    reset: () => change(null),
    runPreview,
    runApply,
    retry: () => (failure?.operation === "apply" && current ? runApply() : runPreview()),
  };
}
