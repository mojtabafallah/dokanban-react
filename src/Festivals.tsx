import { Loader } from "./Loader";
import { useEffect, useState, type FormEvent } from "react";
import { api, number, date, type Product, type Category } from "./api";
import { PersianDate } from "./PersianDate";
import { PriceInput } from "./PriceInput";
import "./festivals.css";

export type Offer = {
  id: number;
  name: string;
  description: string | null;
  amount: number;
  kind: "fixed" | "percent";
  starts_at: string;
  ends_at: string;
};
type Festival = Offer & {
  category_id: number | null;
  product_ids: number[] | null;
};
import { saving } from "./saving";
export function Festivals({
  products,
  categories,
}: {
  products: Product[];
  categories: Category[];
}) {
  const [list, setList] = useState<Festival[]>([]);
  const [editing, edit] = useState<Festival | null>();
  const [busy, setBusy] = useState(true);
  const [error, warn] = useState("");
  const [category, byCategory] = useState(false);
  const [ids, select] = useState<number[]>([]);
  const [query, search] = useState("");
  const [amount, price] = useState("");
  const [percent, percentage] = useState(true);
  async function run(action: () => Promise<void>) {
    warn("");
    setBusy(true);
    try {
      await action();
    } catch (e) {
      warn((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function start(f: Festival | null) {
    edit(f);
    warn("");
    search("");
    select(
      f?.product_ids?.filter((id) => products.some((p) => p.id === id)) ?? [],
    );
    byCategory(!!f?.category_id);
    price(f ? String(f.amount) : "");
    percentage(f?.kind !== "fixed");
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (
      !data.starts_at ||
      !data.ends_at ||
      Date.parse(String(data.starts_at)) >= Date.parse(String(data.ends_at))
    )
      return warn("شروع و پایان را به ترتیب انتخاب کنید.");
    if (!category && !ids.length) return warn("حداقل یک محصول انتخاب کنید.");
    if (!Number(amount) || (percent && Number(amount) > 100))
      return warn("مقدار تخفیف را بررسی کنید.");
    void run(async () => {
      const saved = await api<Festival>(
        editing ? "festivals/" + editing.id : "festivals",
        editing ? "PUT" : "POST",
        {
          ...data,
          amount: Number(amount),
          kind: percent ? "percent" : "fixed",
          product_ids: category ? null : ids,
        },
      );
      setList([saved, ...list.filter((f) => f.id !== saved.id)]);
      edit(undefined);
    });
  }
  useEffect(() => {
    let live = true;
    api<Festival[]>("festivals")
      .then((rows) => {
        if (live) setList(rows);
      })
      .catch((e) => {
        if (live) warn(e.message);
      })
      .finally(() => {
        if (live) setBusy(false);
      });
    return () => {
      live = false;
    };
  }, []);
  return (
    <div className="editor commerce">
      {editing !== undefined && (
        <button
          className="light"
          disabled={busy}
          onClick={() => {
            edit(undefined);
            warn("");
          }}
        >
          بازگشت
        </button>
      )}
      {editing === undefined ? (
        <>
          <button disabled={busy} onClick={() => start(null)}>
            ＋ جشنواره جدید
          </button>
          {!busy && !list.length && !error && (
            <p>
              با انتخاب دسته‌بندی یا چند محصول، برای فروشگاهتان جشنواره بسازید.
            </p>
          )}
          {list.map((f) => (
            <article key={f.id} className="festival-row">
              <strong>
                {f.name} · {saving(f)}
              </strong>
              <div>
                {categories.find((c) => c.id === f.category_id)?.name ??
                  number(f.product_ids?.length ?? 0) + " محصول"}
              </div>
              <small>
                {date(f.starts_at)} تا {date(f.ends_at)}
              </small>
              <div className="row">
                <button disabled={busy} onClick={() => start(f)}>
                  ویرایش
                </button>
                <button
                  disabled={busy}
                  className="light"
                  onClick={() => {
                    if (confirm("جشنواره «" + f.name + "» حذف شود؟"))
                      void run(async () => {
                        await api("festivals/" + f.id, "DELETE");
                        setList(list.filter((x) => x.id !== f.id));
                      });
                  }}
                >
                  حذف
                </button>
              </div>
            </article>
          ))}
        </>
      ) : (
        <form onSubmit={submit}>
          <label>
            نام جشنواره
            <input
              required
              maxLength={100}
              name="name"
              defaultValue={editing?.name}
              placeholder="مثلاً جشنواره یلدا"
            />
          </label>
          <label>
            توضیحات
            <textarea
              name="description"
              maxLength={1000}
              defaultValue={editing?.description ?? ""}
            />
          </label>
          <div className="chips">
            {["محصولات", "دسته‌بندی"].map((title, i) => (
              <button
                type="button"
                key={title}
                className={category === !!i ? "" : "light"}
                onClick={() => byCategory(!!i)}
              >
                {title}
              </button>
            ))}
          </div>
          {category ? (
            <label>
              دسته‌بندی
              <select
                required
                name="category_id"
                defaultValue={editing?.category_id ?? ""}
              >
                <option value="">انتخاب کنید</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <>
              <input
                type="search"
                placeholder="جستجوی محصول"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <small>{number(ids.length)} محصول انتخاب شده</small>
              <div className="festival-options">
                {products
                  .filter((p) => p.name.includes(query.trim()))
                  .map((p) => (
                    <label key={p.id}>
                      <input
                        type="checkbox"
                        checked={ids.includes(p.id)}
                        onChange={(e) =>
                          select(
                            e.target.checked
                              ? [...ids, p.id]
                              : ids.filter((id) => id !== p.id),
                          )
                        }
                      />
                      {p.name}
                    </label>
                  ))}
              </div>
            </>
          )}
          <label>
            نوع تخفیف
            <select
              value={percent ? "percent" : "fixed"}
              onChange={(e) => {
                percentage(e.target.value === "percent");
                price("");
              }}
            >
              <option value="percent">درصدی</option>
              <option value="fixed">تومانی برای هر واحد</option>
            </select>
          </label>
          <label>
            {percent ? "درصد تخفیف (۱ تا ۱۰۰)" : "تخفیف هر واحد (تومان)"}
            <PriceInput value={amount} onPrice={price} />
          </label>
          <small>زمان شمسی به وقت تهران</small>
          <PersianDate
            label="شروع"
            name="starts_at"
            initial={editing?.starts_at}
          />
          <PersianDate
            label="پایان"
            name="ends_at"
            initial={editing?.ends_at}
          />
          <small>
            در صورت هم‌پوشانی، بیشترین تخفیف اعمال می‌شود. کد تخفیف هم روی قیمت
            جشنواره قابل استفاده است.
          </small>
          <button disabled={busy}>ذخیره جشنواره</button>
        </form>
      )}
      {busy && <Loader label="دریافت جشنواره‌ها" />}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
