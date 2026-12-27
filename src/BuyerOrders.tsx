import {SavedOrders} from "./Receipts";
import {onLive} from "./live";
import { Loader } from "./Loader";
import { useEffect, useState } from "react";
import { Package, RefreshCw, X } from "lucide-react";
import { api, date, number } from "./api";
import { ChatLogin } from "./ProductChat";
import "./buyerOrders.css";

const stages = {
  new: "در انتظار آماده‌سازی",
  preparing: "در حال آماده‌سازی",
  shipped: "ارسال شده",
  delivered: "تحویل شده",
};
type Order = {
  id: number;
  created_at: string;
  status: "pending" | "cancelled" | "paid";
  buyer_name?: string;
  postal_code?: string;
  deposit: number;
  paid_at?: string;
  fulfillment?: keyof typeof stages;
  tracking_code?: string;
  shipping: string;
  shipping_cost: number;
  address?: string;
  total: number;
  discount: number;
  items: {
    item: string;
    quantity: number;
    subtotal: number;
    discount: number;
  }[];
};
type Props = {
  slug: string;
  token: string;
  login: (t: string) => void;
  phone: string;
  tracking: number | null;
  track: (id: number | null) => void;
};
export function BuyerOrders({
  slug,
  token,
  login,
  phone,
  tracking,
  track,
}: Props) {
  return (
    <>
      <button className="light chatEntry" onClick={() => track(0)}>
        <Package size={19} />
        سفارش‌های من
      </button>
      {tracking !== null && (
        <dialog
          className="cartSheet buyerOrders"
          aria-label="سفارش‌های من"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => track(null)}
        >
          <header>
            <h2>سفارش‌های من</h2>
            <button
              className="light"
              aria-label="بستن سفارش‌ها"
              onClick={() => track(null)}
            >
              <X size={18} />
            </button>
          </header>
          <SavedOrders slug={slug}/>
          {token ? (
            <History slug={slug} phone={phone} selected={tracking} />
          ) : (
            <details className="shopPolicies"><summary>ورود اختیاری برای دیدن سفارش‌های حساب کاربری</summary><ChatLogin login={login} orders /></details>
          )}
        </dialog>
      )}
    </>
  );
}
function History({
  slug,
  phone,
  selected,
}: {
  slug: string;
  phone: string;
  selected: number;
}) {
  const [page, go] = useState(1);
  const [revision, refresh] = useState(0);
  const [data, set] = useState<{ orders: Order[]; more: boolean }>();
  const [error, warn] = useState("");
  const [paying, wait] = useState(false);
  const [active, expand] = useState(selected);
  useEffect(() => {
    let live = true;
    const stop=onLive("order-paid order-cancelled",()=>void load());
    async function load() {
      try {
        const result = await api<{ orders: Order[]; more: boolean }>(
          "shops/" + encodeURIComponent(slug) + "/orders?page=" + page,
          "GET",
          undefined,
          "buyer",
        );
        if (live) {
          set(result);
          warn("");
        }
      } catch (err) {
        if (live)
          warn(
            err instanceof Error ? err.message : "دریافت سفارش‌ها انجام نشد",
          );
      }
    }
    void load();
    return () => {
      live = false;
      stop();
    };
  }, [slug, page, revision]);
  function change(n: number) {
    set(undefined);
    go(n);
    expand(0);
  }
  return (
    <>
      <div className="cartControls">
        <small>به‌روزرسانی خودکار هر ۳۰ ثانیه</small>
        <button className="light" onClick={() => refresh((n) => n + 1)}>
          <RefreshCw size={16} />
          تازه‌سازی
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <Loader label="دریافت سفارش‌ها" />}
      {data && !data.orders.length && (
        <p>هنوز با این شماره در این فروشگاه سفارشی ثبت نکرده‌اید.</p>
      )}
      {data?.orders.map((o) => (
        <section key={o.id}>
          <button
            className="orderSummary"
            aria-expanded={active === o.id}
            onClick={() => expand(active === o.id ? 0 : o.id)}
          >
            <span>
              سفارش {number(o.id)} <small>{date(o.created_at)}</small>
            </span>
            <b>
              {o.status === "cancelled"
                ? "لغو شده"
                : o.status === "pending"
                  ? o.deposit
                    ? "بیعانه پرداخت شده"
                    : "در انتظار پرداخت"
                  : o.fulfillment
                    ? stages[o.fulfillment]
                    : "پرداخت شده"}
            </b>
            <span>{number(o.total)} تومان</span>
            <small>{active === o.id ? "بستن جزئیات" : "مشاهده جزئیات"}</small>
          </button>
          {active === o.id && (
            <div className="cartTotals">
              {o.buyer_name && <div>خریدار · {o.buyer_name}</div>}
              {o.postal_code && <div>کد پستی {o.postal_code}</div>}
              {o.deposit > 0 && (
                <p>بیعانه پرداخت‌شده {number(o.deposit)} تومان</p>
              )}
              {o.deposit > 0 && o.status === "pending" && (
                <button
                  disabled={paying}
                  onClick={async () => {
                    if (
                      !confirm(
                        "مانده سفارش به مبلغ " +
                          number(o.total - o.deposit) +
                          " تومان از کیف پول پرداخت شود؟",
                      )
                    )
                      return;
                    wait(true);
                    try {
                      await api(
                        "shops/" +
                          encodeURIComponent(slug) +
                          "/orders/" +
                          o.id +
                          "/settle",
                        "POST",
                        undefined,
                        "buyer",
                      );
                      refresh((n) => n + 1);
                    } catch (e) {
                      alert((e as Error).message);
                    } finally {
                      wait(false);
                    }
                  }}
                >
                  پرداخت مانده از کیف پول · {number(o.total - o.deposit)} تومان
                </button>
              )}
              {o.status === "pending" && (
                <p>برای هماهنگی پرداخت با فروشنده تماس بگیرید.</p>
              )}
              {o.paid_at && <p>پرداخت شد · {date(o.paid_at)}</p>}
              {o.tracking_code && (
                <p>
                  کد رهگیری مرسوله <bdi dir="ltr">{o.tracking_code}</bdi>
                </p>
              )}
              {o.items.map((line, i) => (
                <div key={i}>
                  <span>
                    {line.item} × {number(line.quantity)}
                  </span>
                  <b>{number(line.subtotal - line.discount)} تومان</b>
                </div>
              ))}
              {o.discount > 0 && (
                <small>تخفیف اعمال‌شده {number(o.discount)} تومان</small>
              )}
              <div>
                <span>{o.shipping}</span>
                <span>{number(o.shipping_cost)} تومان</span>
              </div>
              {o.address && <p>نشانی تحویل · {o.address}</p>}
              <div>
                <strong>مبلغ کل</strong>
                <strong>{number(o.total)} تومان</strong>
              </div>
              {phone && (
                <a className="button" href={"tel:" + phone}>
                  تماس با فروشنده
                </a>
              )}
            </div>
          )}
        </section>
      ))}
      {data && (page > 1 || data.more) && (
        <div className="cartControls">
          <button disabled={page === 1} onClick={() => change(page - 1)}>
            قبلی
          </button>
          {number(page)}
          <button disabled={!data.more} onClick={() => change(page + 1)}>
            بعدی
          </button>
        </div>
      )}
    </>
  );
}
