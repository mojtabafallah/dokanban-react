import assert from "node:assert/strict";
import test from "node:test";
import { palette } from "../src/palette.ts";

function light(rgb) {
  const [r, g, b] = rgb.map(n => {
    const channel = n / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test("the shop blue uses white text and bright colors use black", () => {
  assert.equal(palette("#1451fa")["--on-primary"], "#ffffff");
  assert.equal(palette("#FACC15")["--on-primary"], "#000000");
  assert.equal(palette("#ffffff")["--on-primary"], "#000000");
  assert.equal(palette("invalid")["--primary"], "#076c60");
});

test("primary text and accents on soft surfaces maintain readable contrast", () => {
  const samples = Array.from({ length: 16 }, (_, i) => i * 17);
  for (const r of samples) for (const g of samples) for (const b of samples) {
    const rgb = [r, g, b];
    const hex = "#" + rgb.map(c => c.toString(16).padStart(2, "0")).join("");
    const colors = palette(hex);
    const bg = light(rgb);
    const ratio = colors["--on-primary"] === "#ffffff" ? 1.05 / (bg + 0.05) : (bg + 0.05) / 0.05;
    assert.ok(ratio >= 4.5, hex);
    const accent = colors["--accent"].match(/\d+/g).map(Number);
    const soft = rgb.map(n => Math.floor(n * 0.1 + 255 * 0.9));
    assert.ok((light(soft) + 0.05) / (light(accent) + 0.05) >= 4.5, hex);
  }
});
