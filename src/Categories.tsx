import { useEffect, useState } from "react";
import { api, type Category } from "./api";

export function Categories({
  items,
  changed,
  close,
}: {
  items: Category[];
  changed: (items: Category[], selected?: number) => void;
  close?: () => void;
}) {
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [suggestions, suggest] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    const timer = setTimeout(
      () =>
        api<string[]>(
          "categories/suggestions?q=" + encodeURIComponent(name.trim()),
        )
          .then((list) => {
            if (live) suggest(list);
          })
          .catch(() => {
            if (live) suggest([]);
          }),
      250,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [name, items]);
  async function save(value: string, id?: number, remove = false) {
    if (busy || !value.trim()) return;
    if (
      remove &&
      !confirm("دسته «" + value + "» حذف شود؟ محصولات آن باقی می‌مانند.")
    )
      return;
    setBusy(true);
    setError("");
    try {
      const result = await api<{ category: Category }>(
        "categories" + (id ? "/" + id : ""),
        remove ? "DELETE" : id ? "PATCH" : "POST",
        { name: value.trim() },
      );
      changed(
        remove
          ? items.filter((i) => i.id !== id)
          : id
            ? items.map((i) => (i.id === id ? result.category : i))
            : [...items, result.category],
        id ? undefined : result.category.id,
      );
      setEditing(undefined);
      setName("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const content = (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save(name, editing);
        }}
      >
        <label>
          {editing ? "نام جدید" : "نام دستهٔ جدید"}
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="مثلاً کفش ورزشی"
            required
            maxLength={100}
          />
        </label>
        <button disabled={busy || !name.trim()}>
          {editing ? "ذخیره نام" : "افزودن دسته"}
        </button>
        {editing && (
          <button
            type="button"
            className="light"
            onClick={() => {
              setName("");
              setEditing(undefined);
            }}
          >
            انصراف
          </button>
        )}
      </form>
      {error && <p role="alert">{error}</p>}
      {!editing && suggestions.length > 0 && (
        <>
          <p>پیشنهاد از فروشگاه‌های دیگر</p>
          <div className="chips">
            {suggestions
              .filter((s) => !items.some((i) => i.name === s))
              .map((s) => (
                <button
                  type="button"
                  key={s}
                  disabled={busy}
                  className="light"
                  onClick={() => save(s)}
                >
                  ＋ {s}
                </button>
              ))}
          </div>
        </>
      )}
      {items.map((i) => (
        <div key={i.id} className="line">
          <strong>{i.name}</strong>
          <button
            type="button"
            className="light"
            disabled={busy}
            onClick={(e) => {
              setName(i.name);
              setEditing(i.id);
              e.currentTarget
                .closest(".editor")
                ?.querySelector("input")
                ?.focus();
            }}
          >
            ویرایش
          </button>
          <button
            type="button"
            className="danger"
            disabled={busy}
            onClick={() => save(i.name, i.id, true)}
          >
            حذف
          </button>
        </div>
      ))}
    </>
  );
  if (!close) return <div className="editor">{content}</div>;
  return (
    <dialog
      className="editor"
      ref={(el) => {
        el?.showModal();
      }}
      onClose={close}
      onCancel={(e) => {
        if (busy) e.preventDefault();
      }}
    >
      <div className="row">
        <h2>دسته‌بندی‌های من</h2>
        <button type="button" className="light" disabled={busy} onClick={close}>
          تمام
        </button>
      </div>
      {content}
    </dialog>
  );
}
