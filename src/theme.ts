import { useEffect, useLayoutEffect, useState } from "react";
import { api, type Store } from "./api";

export const validColor = (value: string) => /^#[0-9a-f]{6}$/i.test(value);

export function palette(color: string) {
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  function luminance(channels: number[]) {
    return channels.reduce((sum, c, i) => {
      const v = c / 255;
      return (
        sum +
        [0.2126, 0.7152, 0.0722][i] *
          (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      );
    }, 0);
  }
  let ink = rgb;
  while (luminance(ink) > 0.125) ink = ink.map((c) => Math.floor(c * 0.9));
  return {
    "--primary": color,
    "--on-primary": luminance(rgb) > 0.179 ? "#000000" : "#ffffff",
    "--accent": "rgb(" + ink.join(",") + ")",
  };
}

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
    const timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("theme:" + slug)
        : null;
    if (channel) channel.onmessage = refresh;
    return () => {
      active = false;
      clearInterval(timer);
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
