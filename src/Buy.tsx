import { Loader } from "./Loader";
import { useState, useRef, type FormEvent } from "react";
import {
  ShoppingBag,
  Trash2,
  Minus,
  Plus,
  X,
  Package,
  CheckCircle2,
} from "lucide-react";
import { api, digits, number, imageUrl, type Product } from "./api";
import { lineKey, type Cart } from "./cart";
import "./cart.css";

export type Shipping = {
  id: number;
  name: string;
  amount: number;
  kind: string;
  free_from?: number;
};
type Quote = {
  buyer_mobile: string;
  request_id: string;
  subtotal: number;
  discount: number;
  shipping_cost: number;
  total: number;
  balance: number;
  lines: { subtotal: number }[];
};
type Receipt = { deposit: number; id: number; total: number; status: string };
export function Buy({
  track,
  token,
  login,
  slug,
  products,
  methods,
  cart,
  phone,
}: {
  track: (id: number) => void;
  token: string;
  login: (t: string) => void;
  slug: string;
  products: Product[];
  methods: Shipping[];
  cart: Cart;
  phone: string;
}) {
  const [mobile, setMobile] = useState("");
  const [sent, send] = useState(false);

  const [shipping, choose] = useState<number>();
  const [code, typeCode] = useState("");
  const [address, write] = useState("");
  const [name, setName] = useState("");
  const [postal, setPostal] = useState("");
  const [payment, pay] = useState("manual");
  const [deposit, setDeposit] = useState(0);
  const wallet = payment !== "manual";
  const partial = payment === "deposit";
  const [quote, calculate] = useState<Quote & { key: string }>();
  const [receipt, done] = useState<Receipt>();
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const lock = useRef(false);
  const method = methods.find((m) => m.id === shipping) ?? methods[0];
  const rows = cart.lines.map((line) => {
    const p = products.find((p) => p.id === line.product_id);
    const v = p?.variants.find((v) => v.id === line.variant_id);
    const valid = p && (line.variant_id !== null ? !!v : !p.variants.length);
    const stock = valid ? (v?.stock ?? p.stock) : 0;
    const price = v?.price ?? p?.price ?? 0;
    const photo = p?.images[(v?.photo ?? 1) - 1]?.image_path;
    return { line, p, v, stock, price, photo };
  });
  const subtotal = rows.reduce((n, r) => n + r.line.quantity * r.price, 0);
  const invalid = rows.some((r) => r.line.quantity > r.stock);
  const key = JSON.stringify([
    cart.lines,
    rows.map((r) => r.price),
    method,
    code.trim(),
  ]);
  const summary = quote?.key === key ? quote : undefined;
  const payload = {
    items: cart.lines,
    shipping_id: method?.id,
    code: code.trim(),
  };
  const path = "shops/" + encodeURIComponent(slug) + "/";
  function reset() {
    calculate(undefined);
    warn("");
    pay("manual");
    setDeposit(0);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current || invalid || !method || !rows.length) return;
    const fields = new FormData(e.currentTarget);
    lock.current = true;
    wait(true);
    warn("");
    try {
      if (!token) {
        if (!sent) {
          await api("auth/send-otp", "POST", { mobile }, "buyer");
          send(true);
          return;
        }
        const result = await api<{ token: string }>(
          "auth/verify-otp",
          "POST",
          { mobile, code: digits(String(fields.get("otp"))) },
          "buyer",
        );
        sessionStorage.setItem("buyer", result.token);
        login(result.token);
        send(false);
      }
      if (!summary) {
        const q = await api<Quote>(path + "quote", "POST", payload, "buyer");
        calculate({ ...q, key });
        document.querySelector(".cartSheet")?.scrollTo(0, 0);
        return;
      }
      if (
        wallet &&
        summary.total &&
        !confirm(
          "مبلغ " +
            number(partial ? deposit : summary.total) +
            " تومان از کیف پول شما پرداخت شود؟",
        )
      )
        return;
      const order = await api<Receipt>(
        path + "orders",
        "POST",
        {
          ...payload,
          address: ["pickup", "coordinate"].includes(method.kind)
            ? null
            : address,
          request_id: summary.request_id,
          total: summary.total,
          buyer_name: name.trim(),
          postal_code: postal || null,
          deposit: partial ? deposit : null,
          payment: wallet ? "wallet" : "manual",
        },
        "buyer",
      );
      done(order);
      cart.clear();
      reset();
      write("");
      setName("");
      setPostal("");
      typeCode("");
    } catch (e) {
      warn((e as Error).message);
      if (summary && (e as Error).message.includes("مبلغ تغییر"))
        calculate(undefined);
    } finally {
      wait(false);
      lock.current = false;
    }
  }
  function close() {
    if (!busy) {
      cart.show(false);
      reset();
      done(undefined);
      warn("");
    }
  }
  return (
    <>
      <button className="cartLauncher" onClick={() => cart.show(true)}>
        <ShoppingBag size={21} />
        سبد خرید <b>{number(cart.count)}</b>
      </button>
      {cart.open && (
        <dialog
          className="cartSheet"
          aria-label="سبد خرید"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={(e) => {
            e.preventDefault();
            close();
          }}
        >
          <header>
            <h2>
              {receipt
                ? "نتیجه سفارش"
                : summary
                  ? "مشخصات و پرداخت"
                  : "سبد خرید"}
            </h2>
            <button
              className="light"
              disabled={busy}
              onClick={close}
              aria-label="بستن سبد"
            >
              <X size={20} />
            </button>
          </header>
          {receipt ? (
            <div className="cartEmpty" role="status">
              <CheckCircle2 size={44} />
              <h2>سفارش شماره {number(receipt.id)} ثبت شد</h2>
              <strong>{number(receipt.total)} تومان</strong>
              {receipt.deposit > 0 && receipt.status === "pending" ? (
                <p>
                  بیعانه {number(receipt.deposit)} تومان پرداخت شد. مانده{" "}
                  {number(receipt.total - receipt.deposit)} تومان را از
                  «سفارش‌های من» پرداخت کنید.
                </p>
              ) : receipt.status === "paid" ? (
                <p>پرداخت با موفقیت انجام شد.</p>
              ) : (
                <>
                  <p>
                    سفارش در انتظار پرداخت است. برای هماهنگی پرداخت با فروشنده
                    تماس بگیرید.
                  </p>
                  {phone && (
                    <a className="button" href={"tel:" + phone}>
                      تماس با فروشنده
                    </a>
                  )}
                </>
              )}
              <button
                onClick={() => {
                  close();
                  track(receipt.id);
                }}
              >
                پیگیری سفارش
              </button>
              <button className="light" onClick={close}>
                بازگشت به فروشگاه
              </button>
            </div>
          ) : !rows.length ? (
            <div className="cartEmpty">
              <ShoppingBag size={44} />
              <strong>سبد خرید شما خالی است</strong>
              <button onClick={close}>مشاهده محصولات</button>
            </div>
          ) : (
            <form onSubmit={submit} inert={busy}>
              {!summary && (
                <>
                  {cart.error && <p role="status">{cart.error}</p>}
                  {rows.map(({ line, p, v, stock, price, photo }) => (
                    <div className="cartLine" key={lineKey(line)}>
                      {photo ? (
                        <img src={imageUrl(photo)} alt="" />
                      ) : (
                        <Package />
                      )}
                      <div>
                        <strong>
                          {p?.name ?? "کالا از ویترین حذف شده است"}
                        </strong>
                        {v && (
                          <small>
                            {Object.entries(v.options)
                              .map(([k, val]) => k + " " + val)
                              .join(" · ")}
                          </small>
                        )}
                        <small>هر عدد {number(price)} تومان</small>
                        {stock < line.quantity && (
                          <p role="alert">
                            {stock
                              ? "فقط " + number(stock) + " عدد موجود است"
                              : "این کالا دیگر موجود نیست"}
                          </p>
                        )}
                        <div className="cartControls">
                          <div>
                            <button
                              type="button"
                              aria-label="افزایش تعداد"
                              disabled={line.quantity >= Math.min(stock, 1000)}
                              onClick={() => {
                                reset();
                                cart.change(line, line.quantity + 1);
                              }}
                            >
                              <Plus size={16} />
                            </button>
                            <b>{number(line.quantity)}</b>
                            <button
                              type="button"
                              aria-label="کاهش تعداد"
                              disabled={line.quantity === 1}
                              onClick={() => {
                                reset();
                                cart.change(line, line.quantity - 1);
                              }}
                            >
                              <Minus size={16} />
                            </button>
                          </div>
                          <strong>{number(price * line.quantity)} تومان</strong>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="light"
                        aria-label={"حذف " + (p?.name ?? "کالا")}
                        onClick={() => {
                          reset();
                          cart.change(line, 0);
                        }}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  ))}
                  <button type="button" className="light" onClick={close}>
                    ادامه خرید
                  </button>
                </>
              )}
              {!methods.length ? (
                <p role="alert">
                  فروشنده هنوز روش تحویل را تعیین نکرده است.{" "}
                  {phone && <a href={"tel:" + phone}>تماس با فروشنده</a>}
                </p>
              ) : (
                <>
                  {!summary && (
                    <>
                      <label>
                        روش تحویل
                        <select
                          value={method.id}
                          onChange={(e) => {
                            reset();
                            choose(Number(e.target.value));
                          }}
                        >
                          {methods.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ·{" "}
                              {m.kind === "coordinate"
                                ? "توافقی"
                                : m.kind === "flat" && m.amount
                                  ? number(m.amount) + " تومان"
                                  : "رایگان"}
                            </option>
                          ))}
                        </select>
                      </label>
                      {method.kind === "coordinate" && (
                        <small>
                          هزینه احتمالی ارسال جداگانه با فروشنده هماهنگ می‌شود و
                          در مبلغ سفارش نیست.
                        </small>
                      )}
                      {method.kind === "flat" && !!method.free_from && (
                        <small>
                          ارسال رایگان از {number(method.free_from)} تومان پس از
                          تخفیف
                        </small>
                      )}
                      <label>
                        کد تخفیف (اختیاری)
                        <input
                          maxLength={50}
                          value={code}
                          placeholder="کد را وارد کنید"
                          onChange={(e) => {
                            reset();
                            typeCode(e.target.value);
                          }}
                        />
                      </label>
                      {code && (
                        <button
                          type="button"
                          className="light"
                          onClick={() => {
                            reset();
                            typeCode("");
                          }}
                        >
                          حذف کد تخفیف
                        </button>
                      )}
                      {!token && (
                        <>
                          {sent ? (
                            <label>
                              کد پیامک‌شده به {mobile}
                              <input
                                name="otp"
                                key="otp"
                                required
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                maxLength={6}
                              />
                            </label>
                          ) : (
                            <label>
                              شماره موبایل برای تکمیل خرید
                              <input
                                dir="ltr"
                                type="tel"
                                required
                                pattern="09[0-9]{9}"
                                placeholder="09xxxxxxxxx"
                                value={mobile}
                                maxLength={11}
                                onChange={(e) =>
                                  setMobile(digits(e.target.value))
                                }
                              />
                            </label>
                          )}
                          {sent && (
                            <button
                              type="button"
                              className="light"
                              onClick={() => send(false)}
                            >
                              تغییر شماره یا ارسال مجدد
                            </button>
                          )}
                        </>
                      )}
                    </>
                  )}
                  {summary && (
                    <>
                      <button type="button" className="light" onClick={reset}>
                        بازگشت به سبد خرید
                      </button>
                      <label>
                        نام و نام خانوادگی خریدار
                        <input
                          autoComplete="name"
                          required
                          minLength={2}
                          maxLength={100}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                        />
                      </label>
                      <div>
                        موبایل تأییدشده · <bdi>{summary.buyer_mobile}</bdi>
                      </div>
                      {!["pickup", "coordinate"].includes(method.kind) && (
                        <>
                          <label>
                            کد پستی (اختیاری)
                            <input
                              inputMode="numeric"
                              autoComplete="postal-code"
                              pattern="[0-9]{10}"
                              maxLength={10}
                              value={postal}
                              onChange={(e) =>
                                setPostal(
                                  digits(e.target.value).replace(/[^0-9]/g, ""),
                                )
                              }
                            />
                          </label>
                          <label>
                            نشانی تحویل
                            <textarea
                              required
                              maxLength={500}
                              value={address}
                              onChange={(e) => write(e.target.value)}
                            />
                          </label>
                        </>
                      )}
                      {summary.total > 0 && (
                        <label>
                          روش پرداخت
                          <select
                            value={payment}
                            onChange={(e) => pay(e.target.value)}
                          >
                            <option
                              value="deposit"
                              disabled={
                                summary.total < 2 || summary.balance < 1
                              }
                            >
                              بیعانه از کیف پول
                            </option>
                            <option value="manual">
                              هماهنگی پرداخت با فروشنده
                            </option>
                            <option
                              value="wallet"
                              disabled={summary.balance < summary.total}
                            >
                              کیف پول · {number(summary.balance)} تومان{" "}
                              {summary.balance < summary.total
                                ? "(موجودی ناکافی)"
                                : ""}
                            </option>
                          </select>
                        </label>
                      )}
                    </>
                  )}
                </>
              )}
              {partial && summary && (
                <label>
                  بیعانه (تومان)
                  <input
                    required
                    inputMode="numeric"
                    value={deposit ? number(deposit) : ""}
                    onChange={(e) =>
                      setDeposit(
                        Number(
                          digits(e.target.value)
                            .replace(/[^0-9]/g, "")
                            .slice(0, 16),
                        ),
                      )
                    }
                  />
                  <small>
                    حداکثر{" "}
                    {number(Math.min(summary.balance, summary.total - 1))} تومان
                  </small>
                  {deposit > 0 && deposit < summary.total && (
                    <strong>
                      مانده سفارش {number(summary.total - deposit)} تومان
                    </strong>
                  )}
                </label>
              )}
              <div className="cartTotals">
                <div>
                  جمع کالاها ({number(cart.count)} عدد)
                  <b>{number(summary?.subtotal ?? subtotal)} تومان</b>
                </div>
                {summary && (
                  <>
                    <div>
                      تخفیف {code}
                      <b>{number(summary.discount)} تومان</b>
                    </div>
                    <div>
                      هزینه ارسال
                      <b>
                        {method.kind === "coordinate"
                          ? "توافقی"
                          : summary.shipping_cost
                            ? number(summary.shipping_cost) + " تومان"
                            : "رایگان"}
                      </b>
                    </div>
                    <div>
                      مبلغ کل سفارش
                      <strong>{number(summary.total)} تومان</strong>
                    </div>
                    {partial && (
                      <div>
                        پرداخت اکنون<strong>{number(deposit)} تومان</strong>
                      </div>
                    )}
                  </>
                )}
              </div>
              {error && <p role="alert">{error}</p>}
              <button
                disabled={
                  busy ||
                  invalid ||
                  !methods.length ||
                  (!!summary &&
                    (name.trim().length < 2 ||
                      (partial &&
                        (!deposit ||
                          deposit >= summary.total ||
                          deposit > summary.balance))))
                }
              >
                {busy
                  ? <Loader size="compact" label="بررسی سبد خرید" />
                  : !token
                    ? sent
                      ? "تأیید و محاسبه سبد"
                      : "دریافت کد ورود"
                    : summary
                      ? wallet
                        ? partial
                          ? "ثبت و پرداخت بیعانه"
                          : "ثبت و پرداخت از کیف پول"
                        : "ثبت نهایی سفارش"
                      : code
                        ? "اعمال کد و محاسبه سبد"
                        : "ادامه و تکمیل مشخصات"}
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
                      login("");
                      send(false);
                      write("");
                      setName("");
                      setPostal("");
                      reset();
                    }
                  }}
                >
                  تغییر حساب مشتری
                </button>
              )}
            </form>
          )}
        </dialog>
      )}
    </>
  );
}
