let offset = 0;
let now = Date.now();
let timer: number | undefined;
const listeners = new Set<() => void>();
export function serverTime() {
  return Date.now() + offset;
}
function tick() {
  now = serverTime();
  listeners.forEach((fn) => fn());
}
export function syncClock(iso?: string) {
  offset = iso ? Date.parse(iso) - Date.now() : 0;
  tick();
}
export function subscribe(fn: () => void) {
  listeners.add(fn);
  if (listeners.size === 1) {
    tick();
    timer = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
  }
  return () => {
    listeners.delete(fn);
    if (!listeners.size) {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    }
  };
}
export const snapshot = () => now;
