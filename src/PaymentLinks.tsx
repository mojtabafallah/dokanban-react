import { Loader } from "./Loader";
import { useEffect, useState, type FormEvent } from "react";
import { api, date, digits, number } from "./api";
import { PriceInput } from "./PriceInput";
import { Pager } from "./Pager";
type Link = {
  id: number;
  mobile: string;
  amount: number;
  purpose: string;
  seller_card_id: number | null;
  minutes: number;
  expires_at: string;
  sent_at: string | null;
  kind: "card" | "online";
  status: "open" | "paid" | "expired";
  message: string | null;
};
type Data = {
  cards: { id: number; holder: string; last: string }[];
  customers: string[];
  history: Link[];
  gateway: boolean;
  sms: boolean;
  more: boolean;
};
export function PaymentLinks() {
  const [data, set] = useState<Data>();
  const [page, go] = useState(1);
  const [refresh, reload] = useState(0);
  const [mobile, phone] = useState("");
  const [card, select] = useState("");
  const [selectedMode, mode] = useState<boolean>();
  const transfer = selectedMode ?? !data?.gateway;
  const [purpose, describe] = useState("");
  const [minutes, duration] = useState("1440");
  function repeat(link: Link) {
    mode(link.kind === "card");
    select(link.seller_card_id ? String(link.seller_card_id) : "");
    price(String(link.amount));
    phone(link.mobile);
    describe(link.purpose);
    duration(String(link.minutes));
    pick(undefined);
    warn("");
    expand(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  const [amount, price] = useState("");
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const [chosen, pick] = useState<number>();
  const [add, expand] = useState(false);
  useEffect(() => {
    let active = true;
    api<Data>("payment-links?page=" + page)
      .then((d) => {
        if (active) {
          set(d);
          if (d.cards.length === 1) select(String(d.cards[0].id));
        }
      })
      .catch((e) => {
        if (active) warn(e.message);
      });
    return () => {
      active = false;
    };
  }, [page, refresh]);
  async function run(action: () => Promise<void>) {
    wait(true);
    warn("");
    try {
      await action();
      reload((n) => n + 1);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    void run(async () => {
      const link = await api<Link>("payment-links", "POST", {
        ...fields,
        amount: Number(amount),
        mobile,
        kind: transfer ? "card" : "online",
        seller_card_id: transfer ? Number(card) : null,
      });
      go(1);
      pick(link.id);
    });
  }
  if (!data) return error ? <p role="alert">{error}</p> : <Loader label="دریافت اطلاعات" />;
  const active = data.history.find((l) => l.id === chosen);
  return (
    <div className="account editor">
      <div className="chips">
        {["لینک پرداخت", "کارت به کارت"].map((name, i) => (
          <button
            key={name}
            className={!!i === transfer ? "" : "light"}
            onClick={() => {
              mode(!!i);
              pick(undefined);
              warn("");
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {transfer ? (
        <>
          <p>
            مبلغ مستقیم به کارت واریز می‌شود. تأیید واریز را در حساب بانکی بررسی
            کنید.
          </p>
          <div className="row">
            <button className="light" onClick={() => expand(!add)}>
              {add ? "بستن" : "＋ ذخیره کارت جدید"}
            </button>
            {card && (
              <button
                className="light"
                disabled={busy}
                onClick={() => {
                  if (confirm("کارت ذخیره‌شده حذف شود؟"))
                    void run(async () => {
                      await api("seller-cards/" + card, "DELETE");
                      select("");
                    });
                }}
              >
                حذف کارت
              </button>
            )}
          </div>
          {add && (
            <form
              className="note"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void run(async () => {
                  const c = await api<{ id: number }>("seller-cards", "POST", {
                    holder: f.get("holder"),
                    number: digits(String(f.get("card"))).replace(/[ -]/g, ""),
                  });
                  select(String(c.id));
                  expand(false);
                });
              }}
            >
              <label>
                نام صاحب کارت
                <input name="holder" maxLength={60} required />
              </label>
              <label>
                شماره کارت
                <input
                  name="card"
                  autoComplete="off"
                  dir="ltr"
                  inputMode="numeric"
                  maxLength={19}
                  required
                />
              </label>
              <button disabled={busy}>ذخیره کارت</button>
            </form>
          )}
        </>
      ) : (
        !data.gateway && (
          <p role="status">
            زرین‌پال هنوز فعال نیست. فعلاً برای دریافت وجه از کارت به کارت
            استفاده کنید.
          </p>
        )
      )}
      <form onSubmit={create} onChange={() => pick(undefined)}>
        {transfer && (
          <label>
            کارت مقصد
            <select
              required
              value={card}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">انتخاب کارت</option>
              {data.cards.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.holder} · {c.last}
                </option>
              ))}
            </select>
          </label>
        )}
        {data.customers.length > 0 && (
          <label>
            انتخاب از خریداران قبلی
            <select
              value={data.customers.includes(mobile) ? mobile : ""}
              onChange={(e) => phone(e.target.value)}
            >
              <option value="">شماره جدید</option>
              {data.customers.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          شماره همراه گیرنده
          <input
            type="tel"
            dir="ltr"
            required
            pattern="09[0-9]{9}"
            placeholder="09xxxxxxxxx"
            value={mobile}
            onChange={(e) => phone(digits(e.target.value).replace(/\s/g, ""))}
          />
        </label>
        <label>
          مبلغ (تومان)
          <PriceInput value={amount} onPrice={price} />
        </label>
        <label>
          بابت
          <input
            name="purpose"
            value={purpose}
            onChange={(e) => describe(e.target.value)}
            maxLength={120}
            required
            placeholder="مثلاً بیعانه سفارش ۱۲"
          />
        </label>
        <label>
          {transfer ? "مدت اعتبار پیام آماده" : "مدت اعتبار لینک"}
          <select
            name="minutes"
            value={minutes}
            onChange={(e) => duration(e.target.value)}
          >
            {[
              [15, "۱۵ دقیقه"],
              [60, "یک ساعت"],
              [360, "۶ ساعت"],
              [1440, "یک روز"],
              [4320, "۳ روز"],
              [10080, "یک هفته"],
              [43200, "۳۰ روز"],
            ].map(([n, s]) => (
              <option key={n} value={n}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <button disabled={busy || (!transfer && !data.gateway)}>
          ساخت و پیش‌نمایش پیام
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {active?.message && (
        <section
          className="note"
          ref={(el) => {
            if (el) el.scrollIntoView({ block: "nearest" });
          }}
        >
          <strong>
            گیرنده · <bdi>{active.mobile}</bdi>
          </strong>
          <p style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
            {active.message}
          </p>
          <small>تا {date(active.expires_at)}</small>
          {!data.sms && (
            <small style={{ display: "block" }}>
              شماره و متن پیام آماده است. در برنامه پیامک گوشی، ارسال را بزنید.
            </small>
          )}
          <div className="row">
            {data.sms && (
              <button
                disabled={busy || !!active.sent_at}
                onClick={() => {
                  if (confirm("پیام به " + active.mobile + " ارسال شود؟"))
                    void run(async () => {
                      await api("payment-links/" + active.id + "/sms", "POST");
                    });
                }}
              >
                {active.sent_at ? "ارسال شد" : "ارسال پیامک"}
              </button>
            )}
            <a
              className="button"
              href={
                "sms:" +
                active.mobile +
                "?body=" +
                encodeURIComponent(active.message)
              }
            >
              باز کردن پیامک گوشی
            </a>
            <button
              className="light"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(active.message!);
                  warn("متن پیام کپی شد.");
                } catch {
                  warn("متن را انتخاب و کپی کنید.");
                }
              }}
            >
              کپی پیام
            </button>
          </div>
        </section>
      )}
      <h3>درخواست‌های اخیر</h3>
      {data.history.map((l) => (
        <div key={l.id} className="saleLine">
          <div>
            {l.purpose} · {number(l.amount)} تومان
            <small>
              {l.mobile} · {l.kind === "card" ? "کارت به کارت" : "درگاه"} ·{" "}
              {date(l.expires_at)}
            </small>
          </div>
          <div className="chips">
            <button disabled={busy} className="light" onClick={() => repeat(l)}>
              تکرار درخواست
            </button>
            {l.status === "paid" ? (
              "پرداخت شد"
            ) : l.status === "expired" ? (
              "منقضی"
            ) : l.message ? (
              <button
                className="light"
                onClick={() => {
                  pick(l.id);
                  warn("");
                }}
              >
                {l.sent_at ? "پیام ارسال‌شده" : "نمایش پیام"}
              </button>
            ) : (
              "کارت حذف شده"
            )}
          </div>
        </div>
      ))}
      <Pager page={page} go={go} more={data.more} />
    </div>
  );
}
