import { useSyncExternalStore } from "react";
import { startDemo } from "@/lib/guest-session";

let pending: Promise<"/analyst" | "/dashboard"> | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
export function beginDemo() {
  if (pending) return pending;
  pending = startDemo().finally(() => { pending = null; notify(); });
  notify();
  return pending;
}
export function useDemoStarting() {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, () => pending !== null, () => false);
}
