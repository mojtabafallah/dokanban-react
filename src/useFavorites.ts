import { useEffect, useRef, useState } from "react";
import { api, type Product } from "./api";

function readGuest(key: string): number[] {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(stored) ? [...new Set(stored.filter(Number.isSafeInteger))] : [];
  } catch {
    return [];
  }
}

export function useFavorites(slug: string, buyer: string, products?: Product[]) {
  const key = "favorites:" + slug;
  const path = "shops/" + encodeURIComponent(slug) + "/favorites";
  const [ids, setIds] = useState<number[]>(() => buyer ? [] : readGuest(key));
  const [busy, setBusy] = useState(!!buyer);
  const [error, setError] = useState("");
  const [revision, retry] = useState(0);
  const [owner, setOwner] = useState(buyer);
  if (owner !== buyer) {
    setOwner(buyer);
    setIds(buyer ? [] : readGuest(key));
    setBusy(!!buyer);
    setError("");
  }
  const generation = useRef(0);
  const ready = !!products;
  const productIds = useRef<number[]>([]);
  useEffect(() => {
    productIds.current = products?.map(p => p.id) ?? [];
  }, [products]);

  useEffect(() => {
    generation.current++;
    if (!ready || !buyer) return;
    let active = true;
    const guest = readGuest(key);
    async function sync() {
      const visible = new Set(productIds.current);
      const pending = guest.filter(id => visible.has(id));
      for (let i = 0; i < pending.length; i += 100) {
        await api(path, "POST", { ids: pending.slice(i, i + 100) }, "buyer");
        if (!active) return;
      }
      const data = await api<{ ids: number[] }>(path, "GET", undefined, "buyer");
      if (!active) return;
      setIds(data.ids);
      if (pending.length) localStorage.removeItem(key);
    }
    void sync().catch(() => {
      if (active) setError("همگام‌سازی علاقه‌مندی‌ها انجام نشد.");
    }).finally(() => {
      if (active) setBusy(false);
    });
    return () => { active = false; };
  }, [buyer, path, key, ready, revision]);

  async function toggle(id: number) {
    if (busy || error) return;
    const current = generation.current;
    const saved = ids.includes(id);
    const next = saved ? ids.filter(n => n !== id) : [id, ...ids];
    setBusy(true);
    try {
      if (!buyer) localStorage.setItem(key, JSON.stringify(next));
      else if (saved) await api(path + "/" + id, "DELETE", undefined, "buyer");
      else await api(path, "POST", { ids: [id] }, "buyer");
      if (current === generation.current) setIds(next);
    } catch {
      if (current === generation.current) setError("تغییر علاقه‌مندی‌ها ذخیره نشد.");
    } finally {
      if (current === generation.current) setBusy(false);
    }
  }
  const byId = new Map(products?.map(p => [p.id, p]));
  const items = ids.map(id => byId.get(id)).filter((p): p is Product => !!p);
  function reload() {
    setError("");
    setBusy(!!buyer);
    retry(n => n + 1);
  }
  return { items, saved: new Set(ids), busy, toggle, error, reload };
}
