import { PersianDate } from "./PersianDate";
import { useEffect, useState, type FormEvent } from "react";
import { api, digits, number } from "./api";
import { PriceInput } from "./PriceInput";

type Section = "coupons" | "shipping";
type Setting = {
  id: number;
  active: boolean;
  name: string;
  code: string;
  kind: string;
  amount: number;
  free_from?: number;
  minimum?: number;
  cap?: number;
  phones?: string[];
  starts_at?: string;
  ends_at?: string;
  usage_limit?: number;
  per_customer?: number;
  uses_count: number;
};
function Money({
  label,
  name,
  initial,
}: {
  label: string;
  name: string;
  initial?: number;
}) {
  const [value, set] = useState(String(initial ?? ""));
  return (
    <label>
      {label}
      <PriceInput value={value} onPrice={set} name={name} />
    </label>
  );
}
export function Commerce({ section }: { section: Section }) {
  const [list, show] = useState<Setting[]>([]);
  const [editing, edit] = useState<Setting | null>();
  const [busy, setBusy] = useState(false);
  const [error, warn] = useState("");
  const coupon = section === "coupons";
  const [kind, setKind] = useState(coupon ? "percent" : "flat");
  const path = "commerce/" + section;
  useEffect(() => {
    let active = true;
    api<Setting[]>(path)
      .then((data) => {
        if (active) show(data);
      })
      .catch((e) => warn(e.message));
    return () => {
      active = false;
    };
  }, [path]);
  async function act(task: () => Promise<void>) {
    setBusy(true);
    warn("");
    try {
      await task();
    } catch (e) {
      warn((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const field = (key: string) => String(f.get(key) ?? "").trim();
    const n = (key: string) => digits(field(key)).replace(/[,٬]/g, "") || null;
    const date = (key: string) =>
      field(key) ? new Date(field(key)).toISOString() : null;
    const data = {
      kind,
      active: f.has("active"),
      amount: coupon || kind === "flat" ? n("amount") : 0,
      ...(coupon
        ? {
            code: field("code"),
            phones: digits(field("phones"))
              .split(/[،,;\s]+/)
              .filter(Boolean),
            minimum: n("minimum"),
            cap: n("cap"),
            usage_limit: n("usage_limit"),
            per_customer: n("per_customer"),
            starts_at: date("starts_at"),
            ends_at: date("ends_at"),
          }
        : { name: field("name"), free_from: n("free_from") }),
    };
    if (data.amount === null) return warn("مبلغ را وارد کنید.");
    void act(async () => {
      await api(
        editing ? path + "/" + editing.id : path,
        editing ? "PUT" : "POST",
        data,
      );
      edit(undefined);
      show(await api<Setting[]>(path));
    });
  }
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
          <button
            onClick={() => {
              setKind(coupon ? "percent" : "flat");
              edit(null);
              warn("");
            }}
          >
            ＋ {coupon ? "ساخت کد تخفیف" : "روش ارسال جدید"}
          </button>
          {list.map((r) => (
            <section className="variant" key={r.id}>
              <strong>
                {coupon ? r.code : r.name} · {number(r.amount)}
                {r.kind === "percent" ? "٪" : " تومان"}
              </strong>
              <div>
                {r.active ? "فعال" : "غیرفعال"} ·{" "}
                {coupon
                  ? number(r.uses_count) +
                    " استفاده" +
                    (r.usage_limit ? " از " + number(r.usage_limit) : "")
                  : r.kind === "pickup"
                    ? "تحویل حضوری"
                    : r.free_from
                      ? "رایگان از " + number(r.free_from) + " تومان"
                      : r.kind === "free"
                        ? "رایگان"
                        : "نرخ ثابت"}
              </div>
              <div className="chips">
                <button
                  disabled={busy}
                  className="light"
                  onClick={() => {
                    edit(r);
                    setKind(r.kind);
                    warn("");
                  }}
                >
                  ویرایش
                </button>
                <button
                  disabled={busy}
                  className="danger"
                  onClick={() => {
                    if (confirm("این مورد حذف شود؟"))
                      void act(async () => {
                        await api(path + "/" + r.id, "DELETE");
                        show(list.filter((i) => i.id !== r.id));
                      });
                  }}
                >
                  حذف
                </button>
              </div>
            </section>
          ))}
        </>
      ) : (
        <form onSubmit={save}>
          <label>
            {coupon ? "کد تخفیف" : "نام روش ارسال"}
            <input
              name={coupon ? "code" : "name"}
              required
              maxLength={coupon ? 50 : 100}
              placeholder={coupon ? "SALE20" : "مثلاً پست پیشتاز"}
              defaultValue={coupon ? editing?.code : editing?.name}
            />
          </label>
          <label>
            نوع
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              {coupon ? (
                <>
                  <option value="percent">درصدی</option>
                  <option value="fixed">مبلغ ثابت</option>
                </>
              ) : (
                <>
                  <option value="flat">نرخ ثابت</option>
                  <option value="free">ارسال رایگان</option>
                  <option value="pickup">تحویل حضوری</option>
                </>
              )}
            </select>
          </label>
          {kind === "percent" ? (
            <label>
              درصد تخفیف (۱ تا ۱۰۰)
              <input
                required
                inputMode="numeric"
                name="amount"
                defaultValue={editing?.kind === kind ? editing.amount : ""}
              />
            </label>
          ) : kind === "fixed" || kind === "flat" ? (
            <Money
              label={coupon ? "مبلغ تخفیف (تومان)" : "کرایه هر سفارش (تومان)"}
              name="amount"
              initial={editing?.kind === kind ? editing.amount : undefined}
            />
          ) : null}
          {coupon ? (
            <>
              <label>
                برای کد عمومی این بخش را خالی بگذارید
                <textarea
                  name="phones"
                  placeholder="هر شماره در یک خط؛ خالی یعنی همه"
                  defaultValue={editing?.phones?.join("\n")}
                />
              </label>
              <div className="pair">
                <label>
                  تعداد کل
                  <input
                    name="usage_limit"
                    inputMode="numeric"
                    placeholder="نامحدود"
                    defaultValue={editing?.usage_limit ?? ""}
                  />
                </label>
                <label>
                  هر حساب یا مرورگر مهمان
                  <input
                    name="per_customer"
                    inputMode="numeric"
                    placeholder="نامحدود"
                    defaultValue={editing?.per_customer ?? ""}
                  />
                </label>
              </div>
              <small>بازهٔ اعتبار شمسی به وقت تهران (اختیاری)</small>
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
              <Money
                name="minimum"
                label="حداقل خرید (تومان، اختیاری)"
                initial={editing?.minimum}
              />
              {kind === "percent" && (
                <Money
                  name="cap"
                  label="سقف تخفیف (تومان، اختیاری)"
                  initial={editing?.cap}
                />
              )}
            </>
          ) : (
            kind === "flat" && (
              <Money
                name="free_from"
                label="ارسال رایگان از مبلغ پس از تخفیف (تومان، اختیاری)"
                initial={editing?.free_from}
              />
            )
          )}
          <label>
            <input
              type="checkbox"
              name="active"
              defaultChecked={editing?.active ?? true}
            />{" "}
            فعال
          </label>
          <button disabled={busy}>ذخیره</button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
