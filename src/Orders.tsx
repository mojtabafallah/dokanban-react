import { Loader } from "./Loader";
import { useEffect, useState } from "react";
import { api, date, digits, number } from "./api";
import { Pager } from "./Pager";
const stages = {
  new: "جدید",
  preparing: "آماده‌سازی",
  shipped: "ارسال شده",
  delivered: "تحویل شده",
};
const states = {
  pending: "در انتظار پرداخت",
  paid: "پرداخت شده",
  cancelled: "لغو شده",
};
type Order = {
  id: number;
  item: string;
  items?: {
    item: string;
    quantity: number;
    subtotal: number;
    discount: number;
  }[];
  quantity: number;
  created_at: string;
  total: number;
  subtotal: number;
  discount: number;
  shipping_cost: number;
  shipping: string;
  status: keyof typeof states;
  mobile?: string;
  buyer_name?: string;
  postal_code?: string;
  deposit: number;
  address?: string;
  fulfillment?: keyof typeof stages;
  tracking_code?: string;
};
type Page = { data: Order[]; last_page: number };
export function Orders() {
  const [page, go] = useState(1);
  const [data, set] = useState<Page>();
  const [status, filter] = useState("");
  const [query, search] = useState("");
  const [version, reload] = useState(0);
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  useEffect(() => {
    let live = true;
    const timer = setTimeout(
      () =>
        api<Page>(
          "orders?" +
            new URLSearchParams({
              page: String(page),
              status,
              search: digits(query.trim()),
            }),
        )
          .then((r) => {
            if (live) set(r);
          })
          .catch((e) => {
            if (live) warn(e.message);
          }),
      200,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [page, query, status, version]);
  async function move(
    o: Order,
    stage: "cancel" | "preparing" | "shipped" | "delivered",
    tracking_code?: string,
  ) {
    if (
      !confirm(
        "سفارش " +
          number(o.id) +
          " · " +
          (stage === "cancel"
            ? "لغو شود؟"
            : "تغییر به «" + stages[stage] + "»؟"),
      )
    )
      return;
    wait(true);
    warn("");
    try {
      if (stage === "cancel") await api("orders/" + o.id + "/cancel", "POST");
      else
        await api("orders/" + o.id + "/fulfillment", "PATCH", {
          stage,
          tracking_code,
        });
      set(undefined);
      if (
        page > 1 &&
        data?.data.length === 1 &&
        stage === "cancel" &&
        status === "pending"
      )
        go(page - 1);
      reload((v) => v + 1);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <input
        type="search"
        placeholder="شماره سفارش یا محصول"
        value={query}
        onChange={(e) => {
          search(e.target.value);
          go(1);
        }}
      />
      <div className="chips">
        <select
          aria-label="وضعیت پرداخت"
          value={status}
          onChange={(e) => {
            filter(e.target.value);
            go(1);
          }}
        >
          <option value="">همه سفارش‌ها</option>
          {Object.entries(states).map(([key, title]) => (
            <option key={key} value={key}>
              {title}
            </option>
          ))}
        </select>
        <button
          className="light"
          onClick={() => {
            warn("");
            reload((v) => v + 1);
          }}
        >
          تازه‌سازی
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <Loader label="دریافت سفارش‌ها" />}
      {data && !data.data.length && <p>سفارشی پیدا نشد.</p>}
      {data?.data.map((o) => (
        <section className="note" key={o.id}>
          <small>
            شماره {number(o.id)} · {date(o.created_at)}
          </small>
          {o.items?.length ? (
            o.items.map((line, i) => (
              <div key={i}>
                <strong>
                  {line.item} × {number(line.quantity)}
                </strong>{" "}
                · {number(line.subtotal - line.discount)} تومان
              </div>
            ))
          ) : (
            <h3>
              {o.item} × {number(o.quantity)}
            </h3>
          )}
          <div>
            {o.status === "pending" && o.deposit
              ? "بیعانه پرداخت شده"
              : states[o.status]}{" "}
            {o.fulfillment && " · " + stages[o.fulfillment]}
          </div>
          <div>
            {o.shipping} · کرایه {number(o.shipping_cost)} · تخفیف{" "}
            {number(o.discount)}
          </div>
          <b>مبلغ نهایی {number(o.total)} تومان</b>
          {o.buyer_name && <div>خریدار · {o.buyer_name}</div>}
          {o.deposit > 0 && (
            <div>
              بیعانه {number(o.deposit)} تومان · مانده{" "}
              {number(o.status === "paid" ? 0 : o.total - o.deposit)} تومان
            </div>
          )}
          {(o.status === "paid" || o.deposit > 0) && (
            <>
              {o.postal_code && <div>کد پستی {o.postal_code}</div>}
              <div>{o.address}</div>
              {o.mobile && (
                <a href={"tel:" + o.mobile}>
                  تماس با مشتری · <bdi>{o.mobile}</bdi>
                </a>
              )}
            </>
          )}
          {o.status === "paid" && (
            <>
              {o.tracking_code && (
                <div>
                  کد رهگیری · <bdi>{o.tracking_code}</bdi>
                </div>
              )}
              <div className="chips">
                {o.fulfillment === "new" && (
                  <button disabled={busy} onClick={() => move(o, "preparing")}>
                    شروع آماده‌سازی
                  </button>
                )}
                {o.fulfillment === "preparing" && o.address && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void move(
                        o,
                        "shipped",
                        String(
                          new FormData(e.currentTarget).get("tracking") || "",
                        ),
                      );
                    }}
                  >
                    <input
                      name="tracking"
                      placeholder="کد رهگیری (اختیاری)"
                      maxLength={80}
                    />
                    <button disabled={busy}>ثبت ارسال</button>
                  </form>
                )}
                {(o.fulfillment === "shipped" ||
                  (o.fulfillment === "preparing" && !o.address)) && (
                  <button disabled={busy} onClick={() => move(o, "delivered")}>
                    تأیید تحویل
                  </button>
                )}
              </div>
            </>
          )}
          {o.status === "pending" && !o.deposit && (
            <div className="chips">
              <button
                disabled={busy}
                className="danger"
                onClick={() => move(o, "cancel")}
              >
                لغو سفارش
              </button>
            </div>
          )}
        </section>
      ))}
      <Pager page={page} more={page < (data?.last_page ?? 1)} go={go} />
    </>
  );
}
