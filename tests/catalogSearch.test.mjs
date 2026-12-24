import test from "node:test";
import assert from "node:assert/strict";
import { indexCatalog, searchCatalog } from "../src/catalogSearch.ts";

const catalog = indexCatalog([
  { name: "کیف چرمی", category_id: 2, variants: [], stock: 5 },
  { name: "کفش مجلسی", category_id: 1, description: "پاشنه بلند", stock: 4, variants: [
    { options: { رنگ: "مشکی", سایز: "۳۷" }, stock: 2 },
    { options: { رنگ: "نقره‌ای", سایز: "۳۸" }, stock: 2 },
    { options: { رنگ: "سبز", سایز: "۳۸" }, stock: 0 },
  ] },
], [{ id: 1, name: "زنانه" }]);
const find = (query, category = 0) => searchCatalog(catalog, query, category);

test("Persian order, half spaces, Arabic letters and digits", () => {
  for (const q of ["کفش نقره ای مجلسی", "كفش مجلسي نقره‌ای", "38 نقره ای پاشنه زنانه"]) {
    const r = find(q);
    assert.equal(r.results.length, 1);
    assert.equal(r.results[0].variant.options.رنگ, "نقره‌ای");
    assert.equal(r.missed, false);
  }
});
test("a variant must satisfy every attribute", () => {
  assert.ok(find("مشکی 38").missed);
  assert.equal(find("سبز").results[0].available, false);
});
test("similar and fallback results stay separate from full matches", () => {
  const miss = find("کفش مجلسی طلایی");
  assert.equal(miss.results.length, 0);
  assert.equal(miss.suggestions[0].product.name, "کفش مجلسی");
  assert.ok(miss.similar);
  assert.ok(find("xyz").suggestions.length);
  assert.equal(find("xyz").similar, false);
  assert.equal(find("کفش", 2).missed, false);
  assert.equal(find("").results.length, 2);
});
