import { Loader } from "./Loader";
import { useEffect, useState, type FormEvent } from "react";
import { api, digits, number } from "./api";
import { PriceInput } from "./PriceInput";
import { date } from "./api";
import { Pager } from "./Pager";

const kinds: Record<string, string> = {
  purchase: "خرید از فروشگاه",
  order: "فروش",
  deposit: "بیعانه",
  withdrawal: "تسویه",
  subscription: "پورسانت",
  payment_link: "لینک پرداخت",
  gateway_credit: "اعتبار پرداخت اینترنتی",
  renewal: "تمدید اشتراک",
};
const states: Record<string, string> = {
  pending: "در انتظار پایا",
  paid: "انجام شد",
  rejected: "رد و برگشت وجه",
};
type Entry = {
  id: number;
  kind: string;
  status: string;
  amount: number;
  reference: string;
  created_at: string;
};
type Offer = {
  available: boolean;
  price: number;
  plan_name: string;
  invoice_id: number | null;
  last_paid_id: number | null;
  ends_at?: string;
  trial_ends_at?: string;
  in_trial: boolean;
};
type Balance = {
  request_id: string;
  balance: number;
  pending: number;
  minimum: number;
  has_iban: boolean;
  iban_last4?: string;
  renewal?: Offer;
  entries: { data: Entry[]; last_page: number };
};
export function Wallet() {
  const [data, set] = useState<Balance>();
  const [page, go] = useState(1);
  const [version, reload] = useState(0);
  const [error, warn] = useState("");
  const [message, notify] = useState("");
  const [busy, wait] = useState(false);
  const [amount, enter] = useState("");
  const [withdraw, open] = useState(false);
  const [changeIban, change] = useState(false);
  useEffect(() => {
    let live = true;
    api<Balance>("wallet?page=" + page)
      .then((d) => {
        if (live) {
          set(d);
          wait(false);
        }
      })
      .catch((e) => {
        if (live) {
          warn(e.message);
          wait(false);
        }
      });
    return () => {
      live = false;
    };
  }, [page, version]);
  if (!data) return error ? <p role="alert">{error}</p> : <Loader label="دریافت موجودی" />;
  const offer = data.renewal;
  const trial = offer?.trial_ends_at && offer.in_trial;
  async function submit(path: string, body: object, confirmText: string) {
    if (busy || !confirm(confirmText)) return;
    wait(true);
    warn("");
    notify("");
    try {
      const result = await api<{ id: number; ends_at: string }>(
        "wallet/" + path,
        "POST",
        body,
      );
      notify(
        path === "renew"
          ? "اشتراک تا " + date(result.ends_at) + " تمدید شد."
          : "درخواست شماره " + number(result.id) + " برای حسابدار ارسال شد.",
      );
      enter("");
      open(false);
      change(false);
      go(1);
      reload((n) => n + 1);
    } catch (e) {
      warn((e as Error).message);
      wait(false);
    }
  }
  function request(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!data) return;
    const iban = digits(String(new FormData(e.currentTarget).get("iban") ?? ""))
      .replace(/[\s-]/g, "")
      .toUpperCase();
    void submit(
      "withdrawals",
      { amount, iban: iban || null, request_id: data.request_id },
      "درخواست تسویه " +
        number(Number(amount)) +
        " تومان به شبای " +
        (iban || "پایان‌یافته به " + data.iban_last4) +
        " ثبت شود؟",
    );
  }
  return (
    <>
      <section className="balance">
        <small>موجودی قابل برداشت</small>
        <h2>{number(data.balance)} تومان</h2>
        <div>در انتظار تسویه · {number(data.pending)} تومان</div>
      </section>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
      <section className="note">
        <div className="row">
          <strong>تسویه به حساب بانکی</strong>
          <button
            className="light"
            disabled={busy || data.balance < data.minimum}
            onClick={() => open(!withdraw)}
          >
            {withdraw ? "انصراف" : "درخواست تسویه"}
          </button>
        </div>
        <small>حداقل تسویه {number(data.minimum)} تومان</small>
        {withdraw && (
          <form onSubmit={request}>
            <label>
              مبلغ به تومان
              <PriceInput value={amount} onPrice={enter} />
            </label>
            <button
              type="button"
              className="light"
              onClick={() => enter(String(data.balance))}
            >
              کل موجودی
            </button>
            {data.has_iban && (
              <label>
                <input
                  type="checkbox"
                  checked={changeIban}
                  onChange={(e) => change(e.target.checked)}
                />{" "}
                تغییر شبای ذخیره‌شده با چهار رقم آخر {data.iban_last4}
              </label>
            )}
            {(!data.has_iban || changeIban) && (
              <label>
                شماره شبا
                <input
                  required
                  dir="ltr"
                  name="iban"
                  placeholder="IR + 24 digits"
                  maxLength={45}
                />
              </label>
            )}
            {amount &&
              (Number(amount) < data.minimum ||
                Number(amount) > data.balance) && (
                <small>مبلغ باید بین حداقل تسویه و موجودی باشد.</small>
              )}
            <button
              disabled={
                busy ||
                Number(amount) < data.minimum ||
                Number(amount) > data.balance
              }
            >
              ثبت درخواست
            </button>
          </form>
        )}
      </section>
      {offer && (
        <section className="note">
          <h3>اشتراک فروشگاه</h3>
          {trial ? (
            <p>دوره رایگان تا {date(offer.trial_ends_at!)}</p>
          ) : (
            offer.ends_at && <p>پایان اشتراک · {date(offer.ends_at)}</p>
          )}
          {offer.price > 0 ? (
            <>
              <p>
                {offer.plan_name} · {number(offer.price)} تومان
              </p>
              {offer.available && offer.price > data.balance && (
                <p>موجودی برای تمدید کافی نیست.</p>
              )}
              {!trial && !offer.available && (
                <p>فروشگاه در حال حاضر امکان تمدید ندارد.</p>
              )}
              <button
                disabled={
                  busy || !offer.available || offer.price > data.balance
                }
                onClick={() =>
                  submit(
                    "renew",
                    {
                      price: offer.price,
                      invoice_id: offer.invoice_id,
                      last_paid_id: offer.last_paid_id,
                    },
                    "برای " +
                      offer.plan_name +
                      " مبلغ " +
                      number(offer.price) +
                      " تومان از کیف پول کسر شود؟",
                  )
                }
              >
                تمدید از کیف پول
              </button>
            </>
          ) : (
            <p>
              تعرفه هنوز تعیین نشده است. برای دریافت صورت‌حساب تیکت بفرستید.
            </p>
          )}
        </section>
      )}
      <h3>گردش کیف پول</h3>
      {!data.entries.data.length && <p>تراکنشی ثبت نشده است.</p>}
      {data.entries.data.map((t) => (
        <section className="note" key={t.id}>
          <div className="row">
            <b>
              {kinds[t.kind] ?? t.kind} · {number(t.id)}
            </b>
            <strong dir="ltr">{number(t.amount)} تومان</strong>
          </div>
          <small>
            {date(t.created_at)} · {states[t.status]}
          </small>
          {t.reference && (
            <div>
              پیگیری · <bdi>{t.reference}</bdi>
            </div>
          )}
        </section>
      ))}
      <Pager page={page} more={page < data.entries.last_page} go={go} />
    </>
  );
}
