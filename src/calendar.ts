const day = 86400000;
const persian = new Intl.DateTimeFormat("fa-IR-u-ca-persian-nu-latn", {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  timeZone: "UTC",
});
const tehran = new Intl.DateTimeFormat("en-GB", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Tehran",
});
function parts(fmt: Intl.DateTimeFormat, ms: number) {
  return Object.fromEntries(
    fmt.formatToParts(ms).map((p) => [p.type, p.value]),
  );
}
export const pad = (n: number | string) => String(n).padStart(2, "0");
export const fa = (v: number | string) =>
  String(v).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
export function wall(ms: number) {
  const p = parts(tehran, ms);
  return {
    date: Date.UTC(+p.year, +p.month - 1, +p.day),
    time: [p.hour, p.minute, p.second],
  };
}
export function localDay(ago = 0) {
  return iso(wall(Date.now()).date - ago * day);
}
export const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
// UTC midnight represents a calendar day. Only timed inputs are converted to real instants.
export function instant(ms: number, time: string[]) {
  const target = ms + (+time[0] * 3600 + +time[1] * 60 + +time[2]) * 1000;
  let guess = target;
  for (let i = 0; i < 3; i++) {
    const p = wall(guess);
    const delta =
      target -
      p.date -
      (+p.time[0] * 3600 + +p.time[1] * 60 + +p.time[2]) * 1000;
    if (!delta) return new Date(guess).toISOString();
    guess += delta;
  }
  return null;
}
export function jalali(ms: number) {
  const p = parts(persian, ms);
  return fa([p.year, pad(p.month), pad(p.day)].join("/"));
}
export function first(ms: number) {
  return ms - (+parts(persian, ms).day - 1) * day;
}
export function move(ms: number, step: number) {
  let start = first(ms);
  const offset = ms - start;
  for (let i = 0; i < Math.abs(step); i++)
    start = first(start + (step > 0 ? 32 : -1) * day);
  return Math.min(start + offset, first(start + 32 * day) - day);
}
const months =
  "فروردین اردیبهشت خرداد تیر مرداد شهریور مهر آبان آذر دی بهمن اسفند".split(
    " ",
  );
export function month(ms: number) {
  const start = first(ms);
  const p = parts(persian, start);
  return {
    title: months[+p.month - 1] + " " + fa(p.year),
    offset: (new Date(start).getUTCDay() + 1) % 7,
    days: Array.from(
      { length: (first(start + 32 * day) - start) / day },
      (_, i) => start + i * day,
    ),
  };
}
