import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useDatasets, type DatasetListItem } from "@/hooks/use-datasets";

interface ActiveDatasetValue {
  datasets: DatasetListItem[];
  readyDatasets: DatasetListItem[];
  activeDataset: DatasetListItem | null;
  loading: boolean;
  error: Error | null;
  retry: () => void;
  selectDataset: (id: string) => void;
}

const ActiveDatasetContext = createContext<ActiveDatasetValue | null>(null);
const storageKey = (userId: string) => `retailinsight.active-dataset.${userId}`;

export function ActiveDatasetProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const query = useDatasets();
  const [choice, setChoice] = useState<{ userId: string; id: string } | null>(null);
  const datasets = useMemo(() => [...(query.data ?? [])].sort((a, b) => Number(a.is_demo) - Number(b.is_demo)), [query.data]);
  const readyDatasets = useMemo(
    () => datasets.filter((dataset) => dataset.status === "ready").sort((a, b) => Number(a.is_demo) - Number(b.is_demo) || b.created_at.localeCompare(a.created_at)),
    [datasets],
  );

  useEffect(() => {
    let id: string | null = null;
    try { id = window.localStorage.getItem(storageKey(userId)); } catch { /* Storage can be unavailable. */ }
    setChoice(id ? { userId, id } : null);
  }, [userId]);

  const remembered = choice?.userId === userId ? datasets.find((dataset) => dataset.id === choice.id) : undefined;
  const activeDataset = remembered ?? readyDatasets[0] ?? null;

  const selectDataset = useCallback((id: string) => {
    setChoice({ userId, id });
    try { window.localStorage.setItem(storageKey(userId), id); } catch { /* Selection still works for this session. */ }
  }, [userId]);

  const value: ActiveDatasetValue = {
    datasets,
    readyDatasets,
    activeDataset,
    loading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
    selectDataset,
  };
  return <ActiveDatasetContext.Provider value={value}>{children}</ActiveDatasetContext.Provider>;
}

export function useActiveDataset() {
  const value = useContext(ActiveDatasetContext);
  if (!value) throw new Error("useActiveDataset must be used inside ActiveDatasetProvider");
  return value;
}
