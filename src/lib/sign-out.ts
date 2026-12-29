import { supabase } from "@/lib/supabase";

export const SIGN_OUT_ERROR = "We couldn't sign you out. Check your connection and try again.";

export function clearAppStorage(): void {
  const storage = window.localStorage;
  const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));
  for (const key of keys) {
    if (key?.startsWith("retailinsight.") || key?.startsWith("retailinsight:")) storage.removeItem(key);
  }
}

/** Navigation and preference removal must wait for verified local sign-out. */
export async function verifiedSignOut(local = false): Promise<void> {
  try {
    let needsLocal = false;
    try {
      const result = local ? await supabase.auth.signOut({ scope: "local" }) : await supabase.auth.signOut();
      needsLocal = !!result.error;
    } catch {
      needsLocal = true;
    }
    if (needsLocal) {
      try { await supabase.auth.signOut({ scope: "local" }); } catch { /* Verify the session below. */ }
    }
    const { data, error } = await supabase.auth.getSession();
    if (error || data.session) throw new Error(SIGN_OUT_ERROR);
    clearAppStorage();
  } catch {
    throw new Error(SIGN_OUT_ERROR);
  }
}