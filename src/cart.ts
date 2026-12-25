import { useState } from "react";
import type { Product } from "./api";
type Line = { product_id: number; variant_id: number | null; quantity: number };
export const lineKey = (line: Line) =>
  line.product_id + ":" + (line.variant_id ?? "");
function load(key: string): Line[] {
  try {
    const values = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(values)
      ? values
          .filter(
            (l) =>
              l &&
              Number.isInteger(l.product_id) &&
              (l.variant_id === null || Number.isInteger(l.variant_id)) &&
              Number.isInteger(l.quantity) &&
              l.quantity > 0 &&
              l.quantity <= 1000,
          )
          .slice(0, 50)
      : [];
  } catch {
    return [];
  }
}
export function useCart(slug: string) {
  const key = "cart:" + slug;
  const [lines, set] = useState<Line[]>(() => load(key));
  const [open, show] = useState(false);
  const [error, warn] = useState("");
  function save(next: Line[]) {
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      warn(
        "ذخیره در مرورگر ممکن نشد. سبد فقط تا زمان باز بودن صفحه حفظ می‌شود.",
      );
    }
  }
  function change(line: Line, quantity: number) {
    save(
      lines
        .map((l) => (lineKey(l) === lineKey(line) ? { ...l, quantity } : l))
        .filter((l) => l.quantity > 0),
    );
  }
  function add(p: Product, v?: Product["variants"][number]) {
    const line = { product_id: p.id, variant_id: v?.id ?? null, quantity: 1 };
    const existing = lines.find((l) => lineKey(l) === lineKey(line));
    warn("");
    if (p.variants.length && !v) return false;
    if (existing) {
      if (existing.quantity >= Math.min(v?.stock ?? p.stock, 1000))
        { warn("تمام موجودی قابل خرید این کالا در سبد است."); return false; }
      else change(existing, existing.quantity + 1);
    } else if (lines.length >= 50) { warn("حداکثر ۵۰ ردیف در هر سفارش مجاز است."); return false; }
    else save([...lines, line]);
    show(true);
    return true;
  }
  return {
    lines,
    open,
    show,
    error,
    add,
    change,
    clear: () => save([]),
    count: lines.reduce((n, l) => n + l.quantity, 0),
  };
}
export type Cart = ReturnType<typeof useCart>;
