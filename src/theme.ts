import {onLive} from "./live";
import { useEffect, useLayoutEffect, useState } from "react";
import { api, type Store } from "./api";

import { palette, validColor } from "./palette";
export { palette, validColor } from "./palette";

export function useStoreTheme(store?: Store) {
  const [override, change] = useState<string>();
  const slug = store?.slug;
  const original = store?.primary_color ?? store?.primaryColor ?? "";
  const color = override ?? (validColor(original) ? original : "#00B894");
  useLayoutEffect(() => {
    if (!slug) return;
    const root = document.documentElement.style;
    const vars = palette(color);
    for (const [name, value] of Object.entries(vars))
      root.setProperty(name, value);
    return () => {
      for (const name of Object.keys(vars)) root.removeProperty(name);
    };
  }, [color, slug]);
  useEffect(() => {
    if (!slug) return;
    let active = true;
    const refresh = async () => {
      if (document.hidden) return;
      try {
        const result = await api<{ primaryColor: string }>(
          "public/stores/" + encodeURIComponent(slug) + "/theme",
        );
        if (active && validColor(result.primaryColor))
          change(result.primaryColor);
      } catch {
        /* Keep the last saved palette when offline. */
      }
    };
    const timer = onLive("theme",()=>refresh());
    document.addEventListener("visibilitychange", refresh);
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("theme:" + slug)
        : null;
    if (channel) channel.onmessage = refresh;
    return () => {
      active = false;
      timer();
      channel?.close();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [slug, color]);
  function saved(next: string) {
    change(next);
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel("theme:" + slug);
      channel.postMessage("saved");
      channel.close();
    }
  }
  return { color, saved };
}
