import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fa, instant, iso, jalali, month, move, pad, wall } from "./calendar";
import "./persianDate.css";

type Props = {
  label: string;
  name?: string;
  initial?: string;
  value?: string;
  onChange?: (date: string) => void;
};
export function PersianDate({ label, name, initial, value, onChange }: Props) {
  const timed = !!name;
  const [saved, save] = useState(initial || "");
  const current = timed ? saved : value;
  const chosen = current
    ? timed
      ? wall(Date.parse(current))
      : { date: Date.parse(current), time: [] }
    : null;
  const [selected, pick] = useState(0);
  const [today, mark] = useState(0);
  const [time, clock] = useState(["00", "00", "00"]);
  const [error, warn] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const grid = month(selected);
  function open() {
    const now = wall(Date.now());
    mark(now.date);
    pick(chosen?.date ?? now.date);
    clock(
      chosen && timed
        ? chosen.time
        : name === "ends_at"
          ? ["23", "59", "59"]
          : ["00", "00", "00"],
    );
    warn("");
    dialog.current?.showModal();
  }
  function submit() {
    const next = timed ? instant(selected, time) : iso(selected);
    if (!next) {
      warn("این ساعت در تاریخ انتخابی وجود ندارد.");
      return;
    }
    save(next);
    onChange?.(next);
    dialog.current?.close();
  }
  return (
    <div className="sh-field">
      <span>{label}</span>
      {timed && <input type="hidden" name={name} value={saved} />}
      <button
        type="button"
        className="sh-open"
        aria-label={label + " شمسی"}
        aria-haspopup="dialog"
        onClick={open}
      >
        <bdi dir={chosen ? "ltr" : "rtl"}>
          {chosen
            ? jalali(chosen.date) +
              (timed ? "   " + fa(chosen.time.join(":")) : "")
            : "انتخاب تاریخ"}
        </bdi>
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path d="M7 2v6m10-6v6M3 11h18" />
        </svg>
      </button>
      {createPortal(
        <dialog
          className="sh-picker"
          onClose={(e) => e.stopPropagation()}
          onCancel={(e) => e.stopPropagation()}
          ref={dialog}
          aria-label={label + " شمسی"}
          dir="rtl"
        >
          <header>
            {[-12, -1, 0, 1, 12].map((step, i) =>
              step ? (
                <button
                  key={step}
                  type="button"
                  aria-label={
                    ["سال قبل", "ماه قبل", "", "ماه بعد", "سال بعد"][i]
                  }
                  onClick={() => pick(move(selected, step))}
                >
                  <span dir="ltr">{["»", "›", "", "‹", "«"][i]}</span>
                </button>
              ) : (
                <strong key={step} aria-live="polite">
                  {grid.title}
                </strong>
              ),
            )}
          </header>
          <div className="sh-grid">
            {["ش", "ی", "د", "س", "چ", "پ", "ج"].map((d) => (
              <small key={d}>{d}</small>
            ))}
            {grid.days.map((d, i) => (
              <button
                type="button"
                key={d}
                className={(i + grid.offset) % 7 === 6 ? "friday" : undefined}
                style={
                  i === 0 ? { gridColumnStart: grid.offset + 1 } : undefined
                }
                aria-label={jalali(d)}
                aria-current={d === today ? "date" : undefined}
                aria-pressed={selected === d}
                onClick={() => pick(d)}
              >
                {fa(i + 1)}
              </button>
            ))}
          </div>
          {timed && (
            <div className="sh-time" dir="ltr">
              {["ساعت", "دقیقه", "ثانیه"].map((unit, i) => (
                <label key={unit}>
                  {unit}
                  <select
                    value={time[i]}
                    onChange={(e) =>
                      clock(time.map((v, k) => (k === i ? e.target.value : v)))
                    }
                  >
                    {Array.from({ length: i ? 60 : 24 }, (_, n) => (
                      <option key={n} value={pad(n)}>
                        {fa(pad(n))}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}
          {error && <p role="alert">{error}</p>}
          <footer>
            <button type="button" onClick={() => pick(today)}>
              امروز
            </button>
            {timed && (
              <button
                type="button"
                onClick={() => {
                  save("");
                  onChange?.("");
                  dialog.current?.close();
                }}
              >
                پاک کردن
              </button>
            )}
            <button type="button" onClick={() => dialog.current?.close()}>
              انصراف
            </button>
            <button type="button" className="sh-ok" onClick={submit}>
              تأیید
            </button>
          </footer>
        </dialog>,
        document.body,
      )}
    </div>
  );
}
