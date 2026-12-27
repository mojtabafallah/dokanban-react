import {onLive} from "./live";
import { Loader } from "./Loader";
import { Fragment, useEffect, useState } from "react";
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
import "./orderGroups.css";
const groups: Record<number,string> = {
  1:"نیازمند بررسی پرداخت",2:"رزرو شده · در انتظار پرداخت",3:"بیعانه پرداخت شده",
  4:"پرداخت شده · جدید",5:"در حال آماده‌سازی",6:"ارسال شده",7:"تحویل شده",8:"لغو شده",
};
type Order = {
  bucket:number;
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
  guest?: boolean;
  late_receipt?:string;
  bank_reference?:string;
  channel?:"online"|"pos"|"transfer"|"wallet";
  mobile?: string;
  buyer_name?: string;
  postal_code?: string;
  deposit: number;
  address?: string;
  fulfillment?: keyof typeof stages;
  tracking_code?: string;
};
type Page = { counts:Record<number,number>; data: Order[]; last_page: number };
export function Orders() {
  const [bucket,group]=useState(0);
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
              grouped:"1",bucket:bucket?String(bucket):"",
              page: String(page),
              status: status==="dispatch" ? "" : status,
              dispatch:status==="dispatch" ? "1" : "0",
              search: digits(query.trim()),
            }),
        )
          .then((r) => {
            if (!live) return;
            if(page>r.last_page){go(r.last_page);return}
            set(r);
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
  }, [page, query, status, version,bucket]);
  useEffect(()=>{
    const tick=onLive("order status",()=>{
      if (!document.hidden && !busy && !document.querySelector("input:focus,textarea:focus")) reload(v=>v+1);
    });
    return ()=>tick();
  },[busy]);
  async function confirmDirect(o:Order) {
    if(!confirm("دریافت "+number(o.total)+" تومان برای سفارش "+number(o.id)+" را در حساب یا کارت‌خوان بررسی کردید؟"+(o.shipping==="تحویل حضوری"?" با تأیید، کالا تحویل‌شده ثبت می‌شود.":"")))return;
    wait(true);warn("");
    try {
      await api("orders/"+o.id+"/confirm","POST",{channel:o.channel});
      reload(v=>v+1);
    } catch(e){warn((e as Error).message)} finally{wait(false)}
  }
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
          search(e.target.value);group(0);set(undefined);
          go(1);
        }}
      />
      <div className="chips">
        <select
          aria-label="وضعیت پرداخت"
          value={status}
          onChange={(e) => {
            filter(e.target.value);group(0);set(undefined);
            go(1);
          }}
        >
          <option value="">همه سفارش‌ها</option>
          <option value="dispatch">پرداخت‌شده‌های منتظر ارسال یا تحویل</option>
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
      {data && <nav className="orderGroups" aria-label="گروه سفارش‌ها">
        {Object.entries({0:"همه",...groups}).map(([key,title])=>{
          const id=Number(key);
          const count=id ? data.counts[id]??0 : Object.values(data.counts).reduce((a,b)=>a+b,0);
          if(id&&!count&&bucket!==id)return null;
          return <button key={key} data-group={id} aria-pressed={bucket===id} onClick={()=>{group(id);go(1);set(undefined);warn("")}}>
            {title}<b>{number(count)}</b>
          </button>
        })}
      </nav>}
      {error && <p role="alert">{error}</p>}
      {!data && !error && <Loader label="دریافت سفارش‌ها" />}
      {data && !data.data.length && <p>سفارشی پیدا نشد.</p>}
      {data?.data.map((o,i) => (
        <Fragment key={o.id}>
        {data.data[i-1]?.bucket!==o.bucket && <h3 className="orderHeading" data-group={o.bucket}>
          {groups[o.bucket]} <small>{number(data.counts[o.bucket])} سفارش</small>
        </h3>}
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
          {o.status==="pending" && <div className="heldUnits">رزرو شده · {o.deposit?"دارای بیعانه":"مهلت پرداخت تا "+date(new Date(Date.parse(o.created_at)+1800000).toISOString())}</div>}
          {o.channel==="online" && o.status==="paid" && <div>پرداخت بانکی تأیید شده · قبل از تحویل این کد را با رسید مشتری تطبیق دهید <bdi>{o.bank_reference}</bdi></div>}
          {o.channel && <strong>{{online:"درگاه آنلاین",pos:"کارت‌خوان",transfer:"کارت به کارت",wallet:"کیف پول"}[o.channel]}</strong>}
          {o.late_receipt && <p role="alert">پرداخت پس از بسته شدن سفارش · مرجع {o.late_receipt} · نیاز به بررسی و بازگشت وجه</p>}
          {o.status==="pending" && (o.channel==="pos"||o.channel==="transfer") && <button disabled={busy} onClick={()=>confirmDirect(o)}>تأیید دریافت وجه{o.shipping==="تحویل حضوری"?" و تحویل":""}</button>}
          {o.guest && <div>خرید مهمان {o.mobile && "· شماره تأیید نشده"}</div>}
          {o.buyer_name && <div>خریدار · {o.buyer_name}</div>}
          {o.deposit > 0 && (
            <div>
              بیعانه {number(o.deposit)} تومان · مانده{" "}
              {number(o.status === "paid" ? 0 : o.total - o.deposit)} تومان
            </div>
          )}
          {(o.guest || o.status === "paid" || o.deposit > 0) && (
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
                {((o.channel==="online" && !o.address && o.fulfillment==="new") || o.fulfillment === "shipped" ||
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
        </Fragment>
      ))}
      <Pager page={page} more={page < (data?.last_page ?? 1)} go={go} />
    </>
  );
}
