export type Point = [number, number];
export type Place = { point: Point; approximate: boolean };

export function parsePlace(value?: string | null): Place | undefined {
  if (!value) return;
  let url: URL;
  try { url = new URL(value); } catch { return; }
  if (!["http:", "https:"].includes(url.protocol)) return;
  const pin = url.searchParams.get("q") || url.searchParams.get("query") ||
    (url.searchParams.has("mlat") ? url.searchParams.get("mlat") + "," + url.searchParams.get("mlon") : "");
  const pair = pin.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  const area = url.hash.match(/^#map=\d+(?:\.\d+)?\/(-?[\d.]+)\/(-?[\d.]+)/)
    ?? url.pathname.match(/@(-?[\d.]+),(-?[\d.]+)/);
  const coords = pair ?? area;
  if (!coords) return;
  const point: Point = [Number(coords[1]), Number(coords[2])];
  if (Math.abs(point[0]) <= 90 && Math.abs(point[1]) <= 180) return { point, approximate: !pair };
}

export function distanceKm(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const h = Math.sin((b[0] - a[0]) * rad / 2) ** 2 +
    Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin((b[1] - a[1]) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}
