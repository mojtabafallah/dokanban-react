import { useEffect, useState } from "react";
import { api } from "./api";
export function useChatCount(path: string, session: string, enabled = true) {
  const [count, set] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    async function refresh() {
      if (document.hidden) return;
      try {
        const result = await api<{ unread: number }>(
          path + "?count=1",
          "GET",
          undefined,
          session,
        );
        if (active) set(result.unread);
      } catch {
        /* The inbox surfaces errors. */
      }
    }
    void refresh();
    const timer = setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("chat-read", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("chat-read", refresh);
    };
  }, [path, session, enabled]);
  return enabled ? count : 0;
}
