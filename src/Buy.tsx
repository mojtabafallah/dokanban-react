import { useState, type FormEvent } from "react";
import { api, digits, number, type Product } from "./api";
export type Shipping = {
  id: number;
  name: string;
  amount: number;
  kind: string;
  free_from?: number;
};
type Quote = {
  request_id: string;
  variant_id?: number;
  subtotal: number;
  discount: number;
  shipping_cost: number;
  total: number;
};
export function Buy({
  variant,
  pick,
  slug,
  item,
  methods,
  select,
}: {
  variant?: Product["variants"][number];
  pick: (value: Product["variants"][number]) => void;
  slug: string;
  item: Product;
  methods: Shipping[];
  select: (photo: number) => void;
}) {
  const [opened, open] = useState(false);
  const [mobile, setMobile] = useState("");
  const [sent, setSent] = useState(false);
  const [token, setToken] = useState(sessionStorage.getItem("buyer") || "");
  const [method, choose] = useState(methods[0]);

  const [qty, quantity] = useState("1");
  const [coupon, apply] = useState("");
  const [calculated, quote] = useState<Quote & { unitPrice: number }>();
  const [order, done] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [error, warn] = useState("");
  const summary =
    order ||
    (calculated?.variant_id === variant?.id &&
      calculated?.unitPrice === (variant?.price ?? item.price))
      ? calculated
      : undefined;
  if (!methods.length || !item.stock) return null;
  if (order)
    return (
      <p role="status">
        سفارش شماره {number(order)} ثبت شد. مبلغ {number(summary!.total)} تومان
        در انتظار تأیید پرداخت است. برای هماهنگی با فروشنده تماس بگیرید.
      </p>
    );
  if (!opened)
    return <button onClick={() => open(true)}>خرید و انتخاب ارسال</button>;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    warn("");
    setBusy(true);
    try {
      if (!token) {
        if (!sent) {
          await api("auth/send-otp", "POST", { mobile });
          setSent(true);
        } else {
          const result = await api<{ token: string }>(
            "auth/verify-otp",
            "POST",
            { mobile, code: digits(String(fields.get("otp"))) },
          );
          sessionStorage.setItem("buyer", result.token);
          setToken(result.token);
        }
        return;
      }
      const data = {
        product_id: item.id,
        variant_id: variant?.id,
        shipping_id: method.id,
        quantity: digits(qty),
        code: coupon,
        address: fields.get("address"),
      };
      const path = "shops/" + slug + "/";
      if (!summary) {
        quote({
          unitPrice: variant?.price ?? item.price,
          ...(await api<Quote>(path + "quote", "POST", data, "buyer")),
          variant_id: variant?.id,
        });
      } else {
        const result = await api<{ id: number }>(
          path + "orders",
          "POST",
          { ...data, request_id: summary.request_id, total: summary.total },
          "buyer",
        );
        done(result.id);
      }
    } catch (e) {
      warn((e as Error).message);
      quote(undefined);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="commerce"
      onSubmit={submit}
      inert={busy}
      onChange={() => quote(undefined)}
    >
      <h2>خرید مستقیم</h2>
      {!token ? (
        <>
          {sent ? (
            <label>
              کد پیامک‌شده به {mobile}
              <input
                name="otp"
                key="otp"
                inputMode="numeric"
                required
                maxLength={6}
                autoComplete="one-time-code"
              />
            </label>
          ) : (
            <label>
              شماره موبایل مشتری
              <input
                key="phone"
                type="tel"
                value={mobile}
                required
                maxLength={11}
                onChange={(e) => setMobile(digits(e.target.value))}
              />
            </label>
          )}
          {sent && (
            <button
              type="button"
              className="light"
              onClick={() => setSent(false)}
            >
              تغییر شماره یا ارسال مجدد
            </button>
          )}
        </>
      ) : (
        <>
          {variant && (
            <label>
              تنوع
              <select
                value={variant.id}
                onChange={(e) => {
                  const v = item.variants.find(
                    (a) => a.id === Number(e.target.value),
                  )!;
                  pick(v);
                  select(v.photo ? v.photo - 1 : 0);
                }}
              >
                {item.variants.map((v) => (
                  <option key={v.id} disabled={!v.stock} value={v.id}>
                    {Object.values(v.options).join(" / ")} · {number(v.price)}{" "}
                    تومان
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            تعداد
            <input
              required
              inputMode="numeric"
              value={qty}
              onChange={(e) => quantity(digits(e.target.value))}
            />
          </label>
          <label>
            روش ارسال
            <select
              value={method.id}
              onChange={(e) =>
                choose(methods.find((m) => m.id === Number(e.target.value))!)
              }
            >
              {methods.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.amount ? number(m.amount) + " تومان" : "رایگان"}
                </option>
              ))}
            </select>
          </label>
          {method.free_from && (
            <small>
              ارسال رایگان از {number(method.free_from)} تومان بعد از تخفیف
            </small>
          )}
          {method.kind !== "pickup" && (
            <label>
              نشانی تحویل
              <textarea required name="address" maxLength={500} />
            </label>
          )}
          <label>
            کد تخفیف (اختیاری)
            <input
              value={coupon}
              onChange={(e) => apply(e.target.value)}
              maxLength={50}
            />
          </label>
          {summary && (
            <section className="variant">
              <div>کالا {number(summary.subtotal)}</div>
              <div>تخفیف {number(summary.discount)}</div>
              <div>ارسال {number(summary.shipping_cost)}</div>
              <strong>قابل پرداخت {number(summary.total)} تومان</strong>
            </section>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy}>
        {busy
          ? "در حال بررسی…"
          : !token
            ? sent
              ? "تأیید شماره"
              : "دریافت کد ورود"
            : summary
              ? "ثبت سفارش"
              : "محاسبه مبلغ نهایی"}
      </button>
      {token && (
        <button
          type="button"
          className="light"
          onClick={async () => {
            try {
              await api("auth/logout", "POST", undefined, "buyer");
            } finally {
              sessionStorage.removeItem("buyer");
              setToken("");
              setSent(false);
              quote(undefined);
            }
          }}
        >
          تغییر حساب مشتری
        </button>
      )}
    </form>
  );
}
