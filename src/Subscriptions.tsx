import {onLive} from "./live";
import { Loader } from "./Loader";
import { useEffect, useState } from "react";
import { api, date, number } from "./api";
import { Pager } from "./Pager";
import { CalendarDays, Wallet, CreditCard } from "lucide-react";
type Info = {
  preference?:string;
  gateway: boolean;
  active: boolean;
  until: string | null;
  days: number;
  balance: number;
  more: boolean;
  offer: {
    in_trial: boolean;
    price: number;
    plan_name: string;
    invoice_id: number | null;
    last_paid_id: number | null;
    available: boolean;
  };
  history: {
    id: number;
    plan: string;
    price: number;
    method: string;
    paid_at: string;
    starts_at: string | null;
    ends_at: string | null;
  }[];
};
const messages: Record<string, string> = {
  paid: "برای بررسی پرداخت، تاریخچه خرید را ببینید.",
  credited: "شرایط اشتراک تغییر کرد. مبلغ پرداختی به کیف پول برگشت.",
  cancelled: "پرداخت لغو شد.",
  unverified:
    "تأیید پرداخت انجام نشد. اگر مبلغ کسر شده، قبل از پرداخت مجدد با پشتیبانی تماس بگیرید.",
};
export function Subscriptions() {
  const [page, go] = useState(1);
  const [data, set] = useState<Info>();
  const [busy, wait] = useState(false);
  const [notice, say] = useState(
    () =>
      messages[new URLSearchParams(location.search).get("payment") ?? ""] ?? "",
  );
  const [error, warn] = useState("");
  const [revision, refresh] = useState(0);
  useEffect(() => {
    if (location.search.includes("payment="))
      history.replaceState(null, "", location.pathname + location.hash);
    let live = true;
    async function load() {
      try {
        const info = await api<Info>("subscriptions?page=" + page);
        if (live) {
          set(info);
          warn("");
        }
      } catch (e) {
        if (live) warn((e as Error).message);
      }
    }
    void load();
    const timer = onLive("subscription",() => {
      if (!document.hidden) void load();
    });
    return () => {
      live = false;
      timer();
    };
  }, [page, revision]);
  if (!data) return error ? <p role="alert">{error}</p> : <Loader label="دریافت اشتراک" />;
  const { offer, balance } = data;
  async function buy(wallet: boolean) {
    if (
      wallet &&
      !confirm(
        "برای " +
          offer.plan_name +
          " مبلغ " +
          number(offer.price) +
          " تومان از کیف پول کسر شود؟",
      )
    )
      return;
    wait(true);
    say("");
    warn("");
    const body = {
      price: offer.price,
      invoice_id: offer.invoice_id,
      last_paid_id: offer.last_paid_id,
    };
    try {
      if (wallet) {
        const bill = await api<{ ends_at: string }>(
          "wallet/renew",
          "POST",
          body,
        );
        say("اشتراک تا " + date(bill.ends_at) + " تمدید شد.");
        go(1);
        refresh((n) => n + 1);
      } else {
        const result = await api<{ url: string }>(
          "subscriptions/pay",
          "POST",
          body,
        );
        location.assign(result.url);
      }
    } catch (e) {
      say((e as Error).message);
      refresh((n) => n + 1);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="account subscriptionPage">
      {(notice || error) && <p role="status">{error || notice}</p>}
      <details className="note">
        <summary>نظرسنجی قیمت اشتراک ماهانه</summary>
        <p>با این امکانات کدام طرح را انتخاب می‌کنید؟ انتخاب شما فقط برای بررسی قیمت است و هیچ مبلغی دریافت یا اشتراکی فعال نمی‌شود.</p>
        <div className="chips">{Object.entries({free:"رایگان · ۳۰ محصول",pro:"حرفه‌ای · ۵۰۰ محصول · ۳۹۹ هزار تومان",plus:"پیشرفته · نامحدود · ۷۹۹ هزار تومان",none:"هیچ‌کدام"}).map(([key,title])=>
        <button key={key} className={data.preference===key?"":"light"} disabled={busy} aria-pressed={data.preference===key} onClick={async()=>{
          wait(true);
          try{await api("subscriptions/interest","POST",{preference:key});set({...data,preference:key});say("نظر شما ثبت شد.")}
          catch(e){say((e as Error).message)}finally{wait(false)}
        }}>{title}</button>)}</div>
      </details>
      <div className="dashSplit">
        <section>
          <div className="dashHead">
            <h2>
              {offer.in_trial
                ? "ماه اول رایگان"
                : data.active
                  ? "اشتراک فعال"
                  : data.until
                    ? "اعتبار پایان یافته"
                    : "بدون اشتراک فعال"}
            </h2>
            <CalendarDays />
          </div>
          <div className="remaining">
            {number(data.active ? data.days : 0)} روز باقی‌مانده
          </div>
          {data.until && <p>پایان اعتبار · {date(data.until)}</p>}
          <small>
            {offer.in_trial
              ? "پس از پایان ماه رایگان، برای دریافت سفارش جدید اشتراک بخرید. مبلغی خودکار کسر نمی‌شود."
              : data.active
                ? "تمدید از پایان اعتبار فعلی محاسبه می‌شود."
                : "مشتری به‌جای محصولات، پیام پایان اشتراک و شماره تماس فروشگاه را می‌بیند. برای بازگشایی ویترین اشتراک را تمدید کنید."}
          </small>
        </section>
        <section>
          <h2>{offer.plan_name}</h2>
          {offer.price > 0 ? (
            <strong>{number(offer.price)} تومان</strong>
          ) : (
            <p>
              تعرفه هنوز تعیین نشده است. <a href="#tickets">تماس با پشتیبانی</a>
            </p>
          )}
          <p>موجودی کیف پول · {number(balance)} تومان</p>
          <button
            disabled={busy || !offer.available || balance < offer.price}
            onClick={() => buy(true)}
          >
            <Wallet />
            پرداخت از کیف پول
          </button>
          {offer.available && balance < offer.price && (
            <small>موجودی کافی نیست.</small>
          )}
          <button
            className="light"
            disabled={busy || !offer.available || !data.gateway}
            onClick={() => buy(false)}
          >
            <CreditCard />
            {data.gateway ? "پرداخت با زرین‌پال" : "زرین‌پال · به‌زودی"}
          </button>
          {offer.in_trial && (
            <small>خرید پس از پایان ماه رایگان فعال می‌شود.</small>
          )}
        </section>
      </div>
      <article>
        <h2>تاریخچه خرید اشتراک</h2>
        {!data.history.length && <p>هنوز خریدی ثبت نشده است.</p>}
        {data.history.map((b) => (
          <div key={b.id} className="saleLine">
            <div>
              <strong>{b.plan}</strong>
              <small>
                خرید · {date(b.paid_at)} · {b.method}
              </small>
              {b.starts_at && b.ends_at && (
                <small>
                  از {date(b.starts_at)} تا {date(b.ends_at)}
                </small>
              )}
            </div>
            <strong>{number(b.price)} تومان</strong>
          </div>
        ))}
        <Pager page={page} more={data.more} go={go} />
      </article>
    </div>
  );
}
