import { useSyncExternalStore } from "react";
import { Timer } from "lucide-react";
import { snapshot, subscribe } from "./saleClock";
import { date, number } from "./api";
const two = new Intl.NumberFormat("fa-IR", { minimumIntegerDigits: 2 });
export function SaleCountdown({
  until,
  compact = false,
}: {
  until: string;
  compact?: boolean;
}) {
  const now = useSyncExternalStore(subscribe, snapshot);
  const left = Math.ceil((Date.parse(until) - now) / 1000);
  if (!(left > 0)) return <small>فروش ویژه پایان یافت</small>;
  const days = Math.floor(left / 86400);
  const time = [
    Math.floor(left / 3600) % 24,
    Math.floor(left / 60) % 60,
    left % 60,
  ]
    .map((n) => two.format(n))
    .join(":");
  return (
    <small
      role="timer"
      className={"saleCountdown" + (compact ? " compact" : "")}
      title={"پایان فروش ویژه · " + date(until)}
    >
      <b>
        <Timer size={15} aria-hidden="true" />{" "}
        {compact ? "فروش ویژه" : "تا پایان فروش ویژه"}
      </b>
      <bdi>
        {days > 0 && number(days) + " روز "}
        <bdi dir="ltr">{time}</bdi>
      </bdi>
    </small>
  );
}
