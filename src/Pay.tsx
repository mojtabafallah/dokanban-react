import { Loader } from "./Loader";
import { useEffect, useState } from "react";
import { api, number, date } from "./api";
type Bill = {
  name: string;
  purpose: string;
  amount: number;
  expires_at: string;
  status: string;
  gateway: boolean;
};
export function Pay({ token }: { token: string }) {
  const [bill, set] = useState<Bill>();
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  const path = "public/pay/" + token;
  useEffect(() => {
    api<Bill>(path)
      .then(set)
      .catch(() => warn("لینک در دسترس نیست."));
  }, [path]);
  return (
    <main>
      <article
        className="login"
        style={{ marginInline: "auto", overflowWrap: "anywhere" }}
      >
        <div className="brand">
          <img src="/brand/dokban.svg" width="44" height="44" alt="" />
          دکان‌بان
        </div>
        {bill ? (
          <>
            <h1>{bill.name}</h1>
            <p>بابت {bill.purpose}</p>
            <h2>{number(bill.amount)} تومان</h2>
            {bill.status === "paid" ? (
              <p role="status">پرداخت با موفقیت ثبت شد.</p>
            ) : bill.status === "expired" ? (
              <p>اعتبار لینک تمام شده است.</p>
            ) : (
              <>
                <p>معتبر تا {date(bill.expires_at)}</p>
                {location.search.includes("returned") && (
                  <p>
                    پرداخت تأیید نشده است. در صورت کسر مبلغ با فروشنده تماس
                    بگیرید.
                  </p>
                )}
                <button
                  disabled={busy || !bill.gateway}
                  onClick={async () => {
                    wait(true);
                    try {
                      const d = await api<{ url: string }>(path, "POST");
                      location.assign(d.url);
                    } catch (e) {
                      warn((e as Error).message);
                      wait(false);
                    }
                  }}
                >
                  {bill.gateway ? "پرداخت با زرین‌پال" : "درگاه غیرفعال است"}
                </button>
              </>
            )}
          </>
        ) : (
          !error && <Loader size="full" label="بررسی پرداخت" />
        )}
        {error && <p role="alert">{error}</p>}
      </article>
    </main>
  );
}
