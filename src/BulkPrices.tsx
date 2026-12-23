import { useEffect, useState, type FormEvent } from "react";
import { api, number, type Category, type Product } from "./api";
import { PriceInput } from "./PriceInput";
import type { Offer } from "./Festivals";
type Preview = {
  preview: string;
  changed: number;
  count: number;
  totals?: { name: string; before: number; after: number }[];
  rows: { name: string; before: number; after: number }[];
};
export function BulkPrices({
  categories,
  update,
}: {
  categories: Category[];
  update: (products: Product[]) => void;
}) {
  const [inventory, stockMode] = useState(false);
  const title = inventory ? "موجودی" : "قیمت";
  const [offers, set] = useState<Offer[]>([]);
  const [amount, price] = useState("");
  const [step, round] = useState("1");
  const [result, show] = useState<Preview>();
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const [notice, say] = useState("");
  const [percent, kind] = useState(true);
  useEffect(() => {
    api<Offer[]>("festivals")
      .then((rows) =>
        set(
          rows.filter(
            (f) =>
              Date.parse(f.starts_at) <= Date.now() &&
              Date.parse(f.ends_at) > Date.now(),
          ),
        ),
      )
      .catch((e) => warn(e.message));
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    const apply =
      (e.nativeEvent as SubmitEvent).submitter?.id === "apply-prices";
    if (
      apply &&
      (!result ||
        !confirm(
          title +
            " " +
            number(result.changed) +
            " محصول تغییر کند؟" +
            (result.rows.some((r) => !r.after && r.before)
              ? inventory
                ? " موجودی بعضی کالاها صفر می‌شود."
                : " بعضی قیمت‌ها صفر می‌شوند."
              : ""),
        ))
    )
      return;
    wait(true);
    warn("");
    say("");
    try {
      const preview = await api<Preview>("bulk-prices", "POST", {
        ...fields,
        field: inventory ? "stock" : "price",
        amount: Number(amount),
        step: Number(step),
        preview: apply ? result?.preview : undefined,
      });
      if (!apply) show(preview);
      else {
        show(undefined);
        say(title + " " + number(preview.changed) + " محصول به‌روز شد.");
        update(await api<Product[]>("products"));
      }
    } catch (e) {
      warn((e as Error).message);
      show(undefined);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="editor account">
      <form
        onChange={() => {
          show(undefined);
          say("");
        }}
        onSubmit={submit}
      >
        <fieldset
          disabled={busy}
          style={{
            display: "grid",
            gap: 14,
            border: 0,
            padding: 0,
            minWidth: 0,
          }}
        >
          <div className="chips">
            {["ویرایش قیمت", "ویرایش موجودی"].map((label, i) => (
              <button
                type="button"
                key={label}
                aria-pressed={inventory === !!i}
                className={inventory === !!i ? "" : "light"}
                onClick={() => {
                  if (inventory !== !!i) {
                    stockMode(!!i);
                    show(undefined);
                    warn("");
                    say("");
                    price("");
                    kind(true);
                  }
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <h2>انتخاب محصولات</h2>
          <small>فقط محصولاتی که همهٔ شرط‌ها را دارند تغییر می‌کنند.</small>
          <label>
            دسته‌بندی
            <select name="category">
              <option value="">همه دسته‌ها</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            جشنواره
            <select name="festival">
              <option value="">همه محصولات</option>
              <option value="0">عضو هر جشنواره فعال</option>
              {offers.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            فیلتر موجودی
            <select name="stock">
              <option value="">همه</option>
              <option value="available">موجود</option>
              <option value="empty">ناموجود</option>
            </select>
          </label>
          {inventory ? (
            <div key="inventory" style={{ display: "grid", gap: 12 }}>
              <h2>تغییر موجودی</h2>
              <label>
                عملیات
                <select name="direction">
                  <option value="up">افزایش موجودی</option>
                  <option value="down">کاهش موجودی</option>
                  <option value="set">تنظیم روی تعداد مشخص</option>
                </select>
              </label>
              <label>
                تعداد (عدد)
                <PriceInput value={amount} onPrice={price} />
              </label>
              <small>
                فیلتر و تغییر موجودی برای هر تنوع جداگانه اعمال می‌شود. تعداد
                کمتر از صفر نمی‌شود. برای ناموجود کردن، تعداد را روی صفر تنظیم
                کنید.
              </small>
            </div>
          ) : (
            <>
              <h2>تغییر قیمت پایه</h2>
              <div className="pair">
                <select aria-label="عملیات" name="direction">
                  <option value="up">افزایش</option>
                  <option value="down">کاهش</option>
                </select>
                <select
                  name="kind"
                  aria-label="نوع تغییر"
                  onChange={(e) => kind(e.target.value === "percent")}
                >
                  <option value="percent">درصدی</option>
                  <option value="fixed">تومانی</option>
                </select>
              </div>
              <label>
                {percent ? "درصد تغییر" : "مبلغ تغییر (تومان)"}
                <PriceInput value={amount} onPrice={price} />
              </label>
              <label>
                رند به مضرب چند تومان؟ (۱ یعنی بدون رند اضافه)
                <PriceInput value={step} onPrice={round} />
              </label>
              <select aria-label="روش رند کردن" name="round">
                <option value="nearest">نزدیک‌ترین مضرب</option>
                <option value="up">رو به بالا</option>
                <option value="down">رو به پایین</option>
              </select>
              <small>
                اگر قیمت جدید به قیمت ویژه یا کمتر از آن برسد، فروش ویژه آن تنوع
                حذف می‌شود. قیمت هر تنوع جدا تغییر می‌کند. تخفیف جشنواره بعد از
                تغییر قیمت اعمال می‌شود. قیمت خط‌خورده‌ای که از قیمت جدید بیشتر
                نباشد حذف می‌شود.
              </small>
            </>
          )}
          <button>پیش‌نمایش تغییرات</button>
          {result && (
            <>
              <strong>
                {number(result.count)} محصول مطابق شرایط ·{" "}
                {number(result.changed)} محصول قابل تغییر
              </strong>
              <div style={{ maxHeight: 360, overflow: "auto" }}>
                {inventory &&
                  result.totals?.map((t, i) => (
                    <div className="note" key={"total" + i}>
                      <strong>جمع موجودی {t.name}</strong> · {number(t.before)}{" "}
                      ← {number(t.after)} عدد
                    </div>
                  ))}
                {result.rows.map((r, i) => (
                  <div className="note" key={i}>
                    {r.name}
                    <div>
                      {number(r.before)} ←{" "}
                      <strong>
                        {number(r.after)} {inventory ? "عدد" : "تومان"}
                      </strong>
                    </div>
                  </div>
                ))}
              </div>
              <button id="apply-prices" disabled={!result.changed}>
                اعمال تغییرات روی {number(result.changed)} محصول
              </button>
            </>
          )}
        </fieldset>
      </form>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}
