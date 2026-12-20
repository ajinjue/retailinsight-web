import { createContext, useCallback, useMemo } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

export interface AnswerRatingValue {
  rating: 1 | -1;
  comment: string | null;
}

export interface AnswerRatings {
  ratings: ReadonlyMap<string, AnswerRatingValue>;
  /** Reloads the saved ratings after a change. */
  refresh: () => Promise<void>;
}

const NONE: ReadonlyMap<string, AnswerRatingValue> = new Map();

/** Ratings for the answers on screen; the default is used where no conversation view provides them. */
export const AnswerRatingsContext = createContext<AnswerRatings>({ ratings: NONE, refresh: async () => undefined });

/** The signed-in user's own ratings (row-level security returns no one else's). */
export function useAnswerRatings(runIds: string[]): AnswerRatings {
  const qc = useQueryClient();
  const sorted = useMemo(() => [...new Set(runIds)].sort(), [runIds]);
  const query = useQuery({
    queryKey: ["answer-ratings", ...sorted],
    enabled: sorted.length > 0,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<Record<string, AnswerRatingValue>> => {
      const { data, error } = await supabase
        .from("answer_feedback")
        .select("analysis_run_id, rating, comment")
        .in("analysis_run_id", sorted);
      if (error) throw new Error("We couldn't load your ratings. Please try again.");
      const found: Record<string, AnswerRatingValue> = {};
      for (const row of data) {
        if (row.rating === 1 || row.rating === -1) found[row.analysis_run_id] = { rating: row.rating, comment: row.comment };
      }
      return found;
    },
  });
  const ratings = useMemo(() => new Map(Object.entries(query.data ?? {})), [query.data]);
  const refresh = useCallback(async () => {
    await qc.invalidateQueries({ queryKey: ["answer-ratings"] });
  }, [qc]);
  return useMemo(() => ({ ratings, refresh }), [ratings, refresh]);
}
