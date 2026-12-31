import { useEffect, useState } from "react";
import { Loader } from "./Loader";
import { api, date, number } from "./api";

type Entry = {
  id: number;
  kind: string;
  status: string;
  amount: number;
  reference: string | null;
  created_at: string;
};

type WalletData = {
  balance: number;
  entries: {
    data: Entry[];
    current_page: number;
    last_page: number;
  };
};

const labels: Record<string, string> = {
  purchase: "خرید از فروشگاه",
  order: "پرداخت سفارش",
  deposit: "بیعانه",
  gateway_credit: "شارژ کیف پول",
  payment_link: "پرداخت",
};

const statuses: Record<string, string> = {
  pending: "در انتظار",
  paid: "موفق",
  rejected: "ناموفق",
};

export function CustomerWallet({ slug }: { slug: string }) {
  const [data, setData] = useState<WalletData>();
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [amount, setAmount] = useState("50000");
  const [topupLoading, setTopupLoading] = useState(false);

  async function loadWallet() {
    setLoading(true);
    try {
      const result = await api<WalletData>(
        "wallet/customer?page=" + page,
        "GET",
        undefined,
        "buyer",
      );
      setData(result);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadWallet();
  }, [page]);

  async function startTopUp() {
    const value = Number(amount);

    if (!Number.isSafeInteger(value) || value < 10000) {
      setError("حداقل مبلغ شارژ کیف پول ۱۰٬۰۰۰ تومان است.");
      return;
    }

    setTopupLoading(true);
    setError("");

    try {
      const result = await api<{ url: string }>(
        "wallet/customer/topup",
        "POST",
        { amount: value, store_slug: slug },
        "buyer",
      );

      if (!result.url || !result.url.startsWith("https://")) {
        throw new Error("آدرس درگاه پرداخت معتبر نیست.");
      }

      window.location.assign(result.url);
    } catch (e) {
      setError((e as Error).message);
      setTopupLoading(false);
    }
  }

  if (loading && !data) return <Loader label="دریافت کیف پول" />;
  if (error && !data) return <p role="alert">{error}</p>;
  if (!data) return null;

  return (
    <div className="customerWallet">
      <section className="balance">
        <small>موجودی کیف پول</small>
        <h2>{number(data.balance)} تومان</h2>
        <p>پرداخت سفارش و بیعانه از موجودی کیف پول امکان‌پذیر است.</p>
      </section>

      <section className="note" style={{ margin: "14px 0", padding: 16 }}>
        <h3 style={{ marginTop: 0 }}>شارژ کیف پول</h3>
        <p>مبلغ موردنظر را به تومان وارد کنید و برای پرداخت به درگاه بروید.</p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void startTopUp();
          }}
        >
          <label htmlFor="customer-wallet-topup">مبلغ شارژ (تومان)</label>
          <input
            id="customer-wallet-topup"
            type="number"
            min="10000"
            required
            value={amount}
            disabled={topupLoading}
            onChange={(event) => setAmount(event.target.value)}
            style={{
              display: "block",
              width: "100%",
              boxSizing: "border-box",
              margin: "10px 0",
              padding: 13,
              border: "1px solid var(--line)",
              borderRadius: 10,
              font: "inherit",
              direction: "ltr",
              textAlign: "right",
            }}
          />
          <button type="submit" disabled={topupLoading || !slug}>
            {topupLoading ? "در حال اتصال به درگاه..." : "شارژ کیف پول"}
          </button>
          <small style={{ display: "block", marginTop: 8 }}>
            حداقل شارژ ۱۰٬۰۰۰ تومان است.
          </small>
        </form>
      </section>

      {error && <p role="alert">{error}</p>}

      <div className="row" style={{ justifyContent: "space-between" }}>
        <h3>تراکنش‌های کیف پول</h3>
        <button className="light" disabled={loading} onClick={() => void loadWallet()}>
          بروزرسانی
        </button>
      </div>

      {loading ? (
        <Loader label="دریافت تراکنش‌ها" />
      ) : !data.entries.data.length ? (
        <p className="accountEmpty">هنوز تراکنشی ثبت نشده است.</p>
      ) : (
        data.entries.data.map((entry) => (
          <section className="note" key={entry.id}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <strong>{labels[entry.kind] || "تراکنش کیف پول"}</strong>
              <strong dir="ltr">{number(entry.amount)} تومان</strong>
            </div>
            <small>
              {date(entry.created_at)} · {statuses[entry.status] || entry.status}
            </small>
            {entry.reference && (
              <div>کد پیگیری: <bdi>{entry.reference}</bdi></div>
            )}
          </section>
        ))
      )}

      {data.entries.last_page > 1 && (
        <div className="row" style={{ justifyContent: "space-between" }}>
          <button
            className="light"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => p - 1)}
          >
            قبلی
          </button>
          <small>{number(page)} از {number(data.entries.last_page)}</small>
          <button
            className="light"
            disabled={page >= data.entries.last_page || loading}
            onClick={() => setPage((p) => p + 1)}
          >
            بعدی
          </button>
        </div>
      )}
    </div>
  );
}