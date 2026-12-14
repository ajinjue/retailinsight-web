import { useCallback, useEffect, useState } from "react";

const storageKey = (userId: string) => `retailinsight.analyst-conversations.${userId}`;

export function useConversationListVisibility(userId: string) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    try {
      setVisible(window.localStorage.getItem(storageKey(userId)) !== "false");
    } catch {
      setVisible(true);
    }
  }, [userId]);

  const toggle = useCallback(() => {
    setVisible((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(storageKey(userId), String(next));
      } catch {
        // The control still works when browser storage is unavailable.
      }
      return next;
    });
  }, [userId]);

  return { visible, toggle };
}
