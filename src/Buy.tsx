import {ChatLogin} from "./ProductChat";
import {Sheet} from "./Sheet";
import {onLive} from "./live";
import {remember} from "./receiptStorage";
import {ReceiptTools} from "./Receipts";
import { Loader } from "./Loader";
import { useEffect, useState, useRef, type FormEvent } from "react";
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
  buyer_mobile: string | null;
  request_id: string;
  subtotal: number;
  discount: number;
  shipping_cost: number;
  total: number;
  balance: number;
  lines: { subtotal: number }[];
};
type Receipt = { tracking_token?:string; channel?:string; url?:string; deposit: number; id: number; total: number; status: string };
export function Buy({
  track,
  token,
  login,
  slug,
  products,
  methods: configured, journey, gateway,
  cart,
  phone,
}: {
  track: (id: number) => void;
  token: string;
  login: (t: string) => void;
  slug: string;
  products: Product[];
  methods: Shipping[]; journey:string; gateway:boolean;
  cart: Cart;
  phone: string;
}) {
  const methods: Shipping[] = [
    configured.find(m=>m.kind==="pickup") ?? {id:-1,name:"تحویل حضوری",kind:"pickup",amount:0},
    {id:-2,name:"ارسال رایگان",kind:"free",amount:0},
  ];
  const [channel, setChannel] = useState(gateway ? "online" : "pos");
  const [mobile, setMobile] = useState("");

  const [verify,ask]=useState(false);
  const [shipping, choose] = useState<number>();
  const [code, typeCode] = useState("");
  const [address, write] = useState("");
  const [postal, setPostal] = useState("");
  const [payment, pay] = useState("manual");
  const [deposit, setDeposit] = useState(0);
  const wallet = payment !== "manual";
  const partial = payment === "deposit";
  const [quote, calculate] = useState<Quote & { key: string }>();
  const [receipt, done] = useState<Receipt>();
  useEffect(()=>onLive("order-paid order-cancelled",(event,id)=>{
    if(!id)return;
    done(current=>current?.id===id?{...current,status:event.slice(6)}:current);
  }),[]);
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
    !!token,
    cart.lines,
    rows.map((r) => r.price),
    method,
    code.trim().toUpperCase(),
  ]);
  const summary = quote?.key === key ? quote : undefined;
  const payload = {
    journey,
    items: cart.lines,
    shipping_id: method?.id,
    code: code.trim().toUpperCase(),
  };
  const path = "shops/" + encodeURIComponent(slug) + (token ? "/" : "/guest/");
  const quick = !token && !code.trim() && ["pickup", "coordinate"].includes(method?.kind);
  function reset() {
    calculate(undefined);
    warn("");
    pay("manual");
    setDeposit(0);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if(!token&&method.id===-2){ask(true);return}
    if (lock.current || invalid || !method || !rows.length) return;
    lock.current = true;
    wait(true);
    warn("");
    try {
      let current = summary;
      if (!current) {
        const q = await api<Quote>(path + "quote", "POST", payload, "buyer");
        current = { ...q, key };
        calculate(current);
        if (!quick || q.total !== subtotal) {
          if (quick) warn("قیمت تغییر کرده است. مبلغ جدید را بررسی کنید.");
          document.querySelector(".cartSheet")?.scrollTo(0, 0);
          return;
        }
      }
      if (
        wallet &&
        current.total &&
        !confirm(
          "مبلغ " +
            number(partial ? deposit : current.total) +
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
          request_id: current.request_id,
          total: current.total,
          buyer_mobile: token ? undefined : mobile || null,
          postal_code: postal || null,
          deposit: partial ? deposit : null,
          channel: wallet ? undefined : channel,
          payment: wallet ? "wallet" : "manual",
        },
        "buyer",
      );
      if(!token)remember(slug,order);
      if (order.url) {
        try {
          sessionStorage.setItem("checkout:"+order.id, JSON.stringify(cart.lines));
        } catch { /* Payment must still work without browser storage. */ }
        window.location.assign(order.url);
        return;
      }
      done(order);
      cart.clear();
      reset();
      write("");
      setMobile("");
      setPostal("");
      typeCode("");
    } catch (e) {
      warn((e as Error).message);
      if ((e as Error).message.includes("مبلغ تغییر"))
        calculate(undefined);
    } finally {
      wait(false);
      lock.current = false;
    }
  }
  function close() {
    if (!busy) {
      ask(false);cart.show(false);
      reset();
      done(undefined);
      setMobile("");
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
                  ? "بررسی سفارش"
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
              {receipt.status==="cancelled"?<p role="alert">سفارش لغو شد. پرداخت نکنید.</p>:receipt.deposit > 0 && receipt.status === "pending" ? (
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
                    {receipt.channel==="transfer" ? "شماره کارت را از فروشنده بگیرید و رسید را برای بررسی به او نشان دهید." : token ? "برای پرداخت با فروشنده هماهنگ کنید." :
                      "برای پرداخت، شماره سفارش را به فروشنده نشان دهید. مهلت پرداخت ۳۰ دقیقه است."}
                  </p>
                  {phone && (
                    <a className="button" href={"tel:" + phone}>
                      تماس با فروشنده
                    </a>
                  )}
                </>
              )}
              {!token && receipt.tracking_token && <ReceiptTools token={receipt.tracking_token} id={receipt.id}/>}
              {token && <button
                onClick={() => {
                  close();
                  track(receipt.id);
                }}
              >
                پیگیری سفارش
              </button>}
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
                            const id=Number(e.target.value);
                            choose(id);
                            if(id===-2&&!token)ask(true);
                            if(id===-2 && channel==="pos") setChannel(gateway?"online":"transfer");
                          }}
                        >
                          {methods.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}{m.id===-2?"":" · "}
                              {m.id===-2?"":m.kind === "coordinate"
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
                            typeCode(e.target.value.trim().toUpperCase());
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
                    </>
                  )}
                  {!wallet && (
                    <label>پرداخت
                      <select value={channel} onChange={e=>setChannel(e.target.value)}>
                        {gateway && <option value="online">آنلاین با درگاه بانکی</option>}
                        {method.kind==="pickup" && <option value="pos">کارت‌خوان فروشگاه</option>}
                        <option value="transfer">کارت به کارت با تأیید فروشنده</option>
                      </select>
                    </label>
                  )}
                  {!token && method.id===-2 && <small>برای ارسال رایگان، تأیید شماره موبایل الزامی است.</small>}
                  {!token && method.id!==-2 && (
                    <details>
                      <summary>افزودن شماره تماس (اختیاری)</summary>
                      <label>
                        برای هماهنگی و اطلاع از وضعیت سفارش، بدون کد ورود
                        <input type="tel" dir="ltr" autoComplete="tel-national"
                          pattern="09[0-9]{9}" placeholder="09xxxxxxxxx" maxLength={11}
                          value={mobile} onChange={e => setMobile(digits(e.target.value))}
                          onInvalid={e => { const d = e.currentTarget.closest("details"); if (d) d.open = true; }}
                        />
                      </label>
                    </details>
                  )}
                  {summary && (
                    <>
                      <button type="button" className="light" onClick={reset}>
                        بازگشت به سبد خرید
                      </button>
                      {token && <div>موبایل تأییدشده · <bdi>{summary.buyer_mobile}</bdi></div>}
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
                      {token && summary.total > 0 && (
                        <label>
                          استفاده از کیف پول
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
                              بدون استفاده از کیف پول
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
              {!partial && <small>{!token && method.id!==-2 && "خرید مهمان بدون ثبت‌نام · "}مهلت رزرو بدون پرداخت ۳۰ دقیقه است.</small>}
              {error && <p role="alert">{error}</p>}
              <button
                disabled={
                  busy ||
                  invalid ||
                  !methods.length ||
                  (!!summary &&
                    (partial &&
                        (!deposit ||
                          deposit >= summary.total ||
                          deposit > summary.balance)))
                }
              >
                {busy
                  ? <Loader size="compact" label="بررسی سبد خرید" />
                  : !token&&method.id===-2?"تأیید شماره و ادامه خرید": (quick || summary) && !wallet && channel==="online" ? "ادامه به درگاه پرداخت" : quick && !summary ? "ثبت سفارش و پرداخت به فروشنده" : summary
                      ? wallet
                        ? partial
                          ? "ثبت و پرداخت بیعانه"
                          : "ثبت و پرداخت از کیف پول"
                        : "ثبت نهایی سفارش"
                      : code
                        ? "اعمال کد و محاسبه سبد"
                        : "ادامه خرید"}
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
                      write("");
                      setMobile("");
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
          {verify&&!token&&<Sheet title="تأیید شماره برای ارسال رایگان" close={()=>ask(false)}><ChatLogin purpose="delivery" login={value=>{ask(false);reset();login(value)}}/></Sheet>}
        </dialog>
      )}
    </>
  );
}
