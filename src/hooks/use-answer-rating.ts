import { apiErrorToast } from "@/lib/api-error-toast";
import { useContext, useState } from "react";
import { api } from "@/lib/api/client";
import { friendlyApiError } from "@/lib/api/errors";
import { AnswerRatingsContext, type AnswerRatingValue } from "@/hooks/use-answer-ratings";

export const COMMENT_MAX_LENGTH = 500;

/** Characters as the API counts them: an accent or emoji is one. */
export const commentLength = (text: string) => Array.from(text).length;

/** One answer's rating: shown at once, saved through the API, and put back if the save fails. */
export function useAnswerRating(runId: string) {
  const { ratings, refresh } = useContext(AnswerRatingsContext);
  const saved = ratings.get(runId) ?? null;
  // undefined: show the saved value; otherwise the latest value this control set.
  const [local, setLocal] = useState<AnswerRatingValue | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const current = local === undefined ? saved : local;

  const change = async (next: AnswerRatingValue | null, failure: (message: string) => string): Promise<boolean> => {
    if (busy) return false;
    const before = local;
    setBusy(true);
    setLocal(next);
    try {
      if (next) {
        const confirmed = await api.rateAnswer(runId, { rating: next.rating, comment: next.comment });
        setLocal({ rating: confirmed.rating, comment: confirmed.comment });
      } else {
        await api.removeRating(runId);
      }
      void refresh();
      return true;
    } catch (error) {
      setLocal(before);
      apiErrorToast(error, failure(friendlyApiError(error).message));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const ratingFailure = (message: string) => `We couldn't save your rating. ${message}`;
  return {
    current,
    busy,
    /** Sets the rating, or removes it (and its comment) when it is already the active one. */
    toggle: (rating: 1 | -1) => change(current?.rating === rating ? null : { rating, comment: current?.comment ?? null }, ratingFailure),
    /** Saves the comment with the current rating; blank text or null removes the comment. */
    saveComment: (text: string | null) => current
      ? change({ rating: current.rating, comment: text?.trim() || null }, (message) => message)
      : Promise.resolve(false),
  };
}
