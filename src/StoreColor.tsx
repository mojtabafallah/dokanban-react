import { Loader } from "./Loader";
import { useState, type CSSProperties } from "react";
import { api, type Store } from "./api";
import { palette, validColor } from "./theme";
const choices = [
  "#00B894",
  "#076C60",
  "#2563EB",
  "#6D28D9",
  "#BE185D",
  "#DC2626",
  "#EA580C",
  "#FACC15",
  "#1E293B",
  "#64748B",
];
export function StoreColor({
  color,
  saved,
}: {
  color: string;
  saved: (next: string) => void;
}) {
  const [draft, setDraft] = useState<string>();
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const preview = draft && validColor(draft) ? draft : color;
  async function commit() {
    if (!draft || !validColor(draft) || busy) return;
    wait(true);
    warn("");
    try {
      const result = await api<{ store: Store }>("store", "PUT", {
        primary_color: draft,
      });
      saved(result.store.primary_color ?? draft);
      setDraft(undefined);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <button
        className="light appearance"
        onClick={() => {
          warn("");
          setDraft(color);
        }}
      >
        <span />
        رنگ فروشگاه
      </button>
      {draft !== undefined && (
        <dialog
          className="editor themeEditor"
          style={palette(preview) as CSSProperties}
          ref={(el) => {
            el?.showModal();
          }}
          onCancel={(e) => {
            if (busy) e.preventDefault();
          }}
          onClose={() => setDraft(undefined)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void commit();
            }}
          >
            <h2>رنگ فروشگاه</h2>
            <div className="sample">
              <strong>پیش‌نمایش ویترین</strong>
              <span>پنل فروشنده و ویترین مشتری</span>
            </div>
            <div className="swatches">
              {choices.map((c) => (
                <button
                  type="button"
                  key={c}
                  aria-label={"رنگ " + c}
                  aria-pressed={c === preview.toUpperCase()}
                  style={{ background: c, color: palette(c)["--on-primary"] }}
                  onClick={() => setDraft(c)}
                >
                  {c === preview.toUpperCase() ? "✓" : ""}
                </button>
              ))}
            </div>
            <label>
              انتخاب رنگ دلخواه
              <input
                type="color"
                value={preview}
                onChange={(e) => setDraft(e.target.value)}
              />
            </label>
            <label>
              کد رنگ
              <input
                dir="ltr"
                spellCheck={false}
                value={draft}
                maxLength={7}
                placeholder="#00B894"
                onChange={(e) => setDraft(e.target.value)}
              />
            </label>
            {!validColor(draft) && (
              <small>
                کد رنگ را با # و شش رقم یا حرف انگلیسی A تا F وارد کنید.
              </small>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="pair">
              <button disabled={busy || !validColor(draft)}>
                {busy ? <Loader size="compact" label="ذخیره رنگ" /> : "ذخیره رنگ"}
              </button>
              <button
                type="button"
                className="light"
                disabled={busy}
                onClick={() => setDraft(undefined)}
              >
                انصراف
              </button>
            </div>
          </form>
        </dialog>
      )}
    </>
  );
}
