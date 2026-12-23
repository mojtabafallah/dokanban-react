import type { Offer } from "./Festivals";
import { number } from "./api";
export function saving(f: Offer) {
  return number(f.amount) + (f.kind === "percent" ? "٪" : " تومان") + " تخفیف";
}
