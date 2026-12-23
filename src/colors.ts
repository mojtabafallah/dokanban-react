import type { Product } from "./api";
export type Variant = Product["variants"][number];
export const isColor = (key: string) =>
  ["رنگ", "color", "colour"].includes(key.trim().toLowerCase());
export const palette = [
  ["مشکی", "#171717"],
  ["سفید", "#FFFFFF"],
  ["طوسی", "#9297A1"],
  ["قرمز", "#DC2626"],
  ["آبی", "#2563EB"],
  ["سرمه‌ای", "#192B54"],
  ["سبز", "#15803D"],
  ["زرد", "#FACC15"],
  ["نارنجی", "#F97316"],
  ["صورتی", "#F9A8D4"],
  ["بنفش", "#9333EA"],
  ["قهوه‌ای", "#844C35"],
  ["کرم", "#F5E5C5"],
  ["فیروزه‌ای", "#14B8A6"],
  ["زرشکی", "#881337"],
  ["طلایی", "#D4AF37"],
] as const;
const aliases: Record<string, string> = {
  سیاه: "مشکی",
  خاکستری: "طوسی",
  black: "مشکی",
  white: "سفید",
  blue: "آبی",
  red: "قرمز",
  green: "سبز",
  pink: "صورتی",
  yellow: "زرد",
  purple: "بنفش",
  gray: "طوسی",
  orange: "نارنجی",
  brown: "قهوه‌ای",
};
const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\s\u200c]/g, "")
    .replaceAll("ي", "ی")
    .replaceAll("ك", "ک");
export function colorCode(name: string) {
  if (/^#[0-9a-f]{6}$/i.test(name)) return name;
  const key = clean(name);
  return palette.find(([n]) => clean(n) === key || n === aliases[key])?.[1];
}
export function colorName(v: Variant) {
  return Object.entries(v.options).find(([key]) => isColor(key))?.[1] ?? "";
}
