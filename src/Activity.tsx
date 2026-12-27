import {onLive} from "./live";
import { PersianDate } from "./PersianDate";
import { localDay as day, jalali, first, move, iso } from "./calendar";
import { useEffect, useState } from "react";
import { api, date, number, type Product } from "./api";
import { Orders } from "./Orders";
import "./activity.css";
type Visit = {
  id: number;
  product: string | null;
  signed_in: boolean;
  via_qr: boolean;
  time: string;
};
type Feed = { events: Visit[]; pending: number };
type Row = {
  id: number;
  name: string;
  views: number;
  qr_views: number;
  purchases: number;
  units: number;
  revenue: number;
};
const labels:Record<string,string>={view:"دیدن",cart:"افزودن به سبد",search:"جستجو",miss:"پیدا نشد",unavailable:"ناموجود",pending:"در انتظار پرداخت",cancelled:"لغو شده",paid:"خرید قطعی"};
type Report = {
  counts: {closed:number|null;peak:number|null;tracked:number;campaigns:Record<string,{scans:number;paid:number}>;view:number;cart:number;orders:number;paid:number;product_qr:number};
  demand: {kind:string;label:string;hits:number}[];
  paths: {time:string;kind:string;steps:{kind:string;label:string}[];orders:string[]}[];
  scans: number;
  products: Row[];
  misses: { term: string; count: number; latest: string }[];
};
function exportRows(rows: Row[], period: string) {
  const lines = [
    [
      "محصول",
      "بازدید",
      "بازدید از QR",
      "خرید قطعی",
      "تعداد فروش",
      "فروش خالص کالا (تومان)",
    ],
    ...rows.map((r) => [
      r.name,
      r.views,
      r.qr_views,
      r.purchases,
      r.units,
      r.revenue,
    ]),
  ];
  const csv = lines
    .map((row) =>
      row
        .map(
          (cell) =>
            '"' +
            String(cell)
              .replace(/^([\s]*[=+@-])/, "'$1")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "products-" + period + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function Stats() {
  const [from, start] = useState(() => day(29));
  const [to, end] = useState(() => day(0));
  const [report, set] = useState<Report>();
  const [term, search] = useState("");
  const [error, warn] = useState("");
  const [metric, sort] = useState<"views" | "purchases" | "units" | "revenue">(
    "views",
  );
  useEffect(() => {
    if (!from || !to || from > to) return;
    let live = true;
    api<Report>("visits/report?from=" + from + "&to=" + to)
      .then((r) => {
        if (live) {
          set(r);
          warn("");
        }
      })
      .catch((e) => {
        if (live) warn(e.message);
      });
    return () => {
      live = false;
    };
  }, [from, to]);
  const rows = (report?.products ?? [])
    .filter((r) => r.name.includes(term.trim()))
    .sort((a, b) => b[metric] - a[metric]);
  const sum = (key: typeof metric) => rows.reduce((n, r) => n + r[key], 0);
  return (
    <>
      <div className="chips">
        <button className="light" onClick={()=>{start(iso(first(Date.parse(day()))));end(day())}}>ماه جاری</button>
        <button className="light" onClick={()=>{
          const current=first(Date.parse(day()));
          start(iso(move(current,-1)));end(iso(current-86400000));
        }}>ماه گذشته</button>
        {[1, 7, 30].map((n) => (
          <button
            key={n}
            className="light"
            onClick={() => {
              start(day(n - 1));
              end(day(0));
            }}
          >
            {n === 1 ? "امروز" : number(n) + " روز اخیر"}
          </button>
        ))}
      </div>
      <div className="pair">
        <PersianDate
          label="از تاریخ"
          value={from}
          onChange={(v) => {
            if (v !== from) {
              start(v);
              set(undefined);
            }
          }}
        />
        <PersianDate
          label="تا تاریخ"
          value={to}
          onChange={(v) => {
            if (v !== to) {
              end(v);
              set(undefined);
            }
          }}
        />
      </div>
      {!from || !to || from > to ? (
        <p>بازهٔ تاریخ را اصلاح کنید.</p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : (
        report && (
          <>
            <h3>از اسکن تا خرید</h3>
            <p>{number(report.scans)} ورود با QR · {number(report.counts.product_qr)} اسکن مستقیم کالا</p>
            <div className="journeyStats">{[["مشاهده محصول",report.counts.view],["سبد خرید",report.counts.cart],["ثبت سفارش",report.counts.orders],["پرداخت موفق",report.counts.paid]].map(([label,n])=><div key={label}><strong>{number(Number(n))}</strong>{label}</div>)}</div>
            <p>{number(Math.max(0,report.counts.tracked-report.counts.orders))} اسکن بدون ثبت سفارش</p>
            {report.products[0]?.views>0 && <p>پربازدیدترین کالا · <strong>{report.products[0].name}</strong> · {number(report.products[0].views)} بازدید، {number(report.products[0].units)} عدد فروش</p>}
            {report.demand.some(s=>s.kind!=="search") && <section className="note">
              <strong>پیشنهاد برای تأمین موجودی</strong>
              {report.demand.filter(s=>s.kind!=="search").slice(0,3).map((s,i)=><div key={i}>{s.label} · {number(s.hits)} بار {labels[s.kind]}</div>)}
            </section>}
            {report.counts.closed!==null && <p>اسکن خارج از ساعات کار فعلی · {number(report.counts.closed)}</p>}
            {report.counts.peak!==null && <p>شلوغ‌ترین ساعت اسکن · {number(report.counts.peak)} تا {number(report.counts.peak+1)} به وقت تهران</p>}
            <details><summary>مقایسه پوسترها و نرخ خرید</summary>
              {Object.entries({door:"در مغازه",window:"ویترین",queue:"صف فروشگاه"}).map(([key,title])=>{
                const v=report.counts.campaigns[key];
                return <p key={key}>{title} · {number(v.scans)} اسکن · {number(v.paid)} خرید · {v.scans?number(Math.round(1000*v.paid/v.scans)/10)+"٪":"—"}</p>;
              })}
              <small>هر بار باز کردن لینک QR یک مراجعه است. تعداد اسکن برابر تعداد افراد یکتا نیست.</small>
            </details>
            <details><summary>مسیر ۵۰ اسکن اخیر</summary>
              {report.paths.map((path,i)=><p key={i}><strong>{date(path.time)} · {path.kind==="scan"?"ویترین":"کالا"}</strong><br/>
                {path.steps.map(s=>labels[s.kind]+" «"+s.label+"»").join(" ← ") || "بدون فعالیت دیگر"} · {path.orders.map(o=>labels[o]).join("، ") || "بدون سفارش"}</p>)}
            </details>
            <details><summary>مشتری‌ها دنبال چه بودند؟</summary>
              {report.demand.map((s,i)=><p key={i}>{s.label} · {labels[s.kind]} · {number(s.hits)} بار</p>)}
              {!report.demand.length && <p>هنوز جستجویی ثبت نشده است.</p>}
            </details>
            <details className="missReport" open>
              <summary>جستجوهای بی‌نتیجه · {number(report.misses.length)} عبارت</summary>
              {!report.misses.length && <p>در این بازه جستجوی بی‌نتیجه ثبت نشده است.</p>}
              <div>
                {report.misses.map(m => (
                  <div key={m.term}>
                    <bdi>{m.term}</bdi>
                    <strong>{number(m.count)} بار</strong>
                    <small>آخرین جستجو · {date(m.latest)}</small>
                  </div>
                ))}
              </div>
            </details>
            <input
              type="search"
              placeholder="جستجوی محصول"
              onChange={(e) => search(e.target.value)}
            />
            <div className="chips">
              <select
                value={metric}
                aria-label="مرتب‌سازی"
                onChange={(e) => sort(e.target.value as typeof metric)}
              >
                <option value="views">پربازدیدترین</option>
                <option value="purchases">بیشترین خرید</option>
                <option value="units">تعداد فروش</option>
                <option value="revenue">مبلغ فروش</option>
              </select>
              <button
                disabled={!rows.length}
                onClick={() =>
                  exportRows(
                    rows,
                    [from, to]
                      .map((v) => jalali(Date.parse(v)).replaceAll("/", "-"))
                      .join("_"),
                  )
                }
              >
                خروجی CSV
              </button>
            </div>
            <div className="balance">
              {number(sum("views"))} بازدید · {number(sum("purchases"))} خرید ·{" "}
              {number(sum("units"))} واحد
              <div>فروش کالا {number(sum("revenue"))} تومان</div>
            </div>
            <small>
              خریدها بر اساس زمان تأیید پرداخت و مبلغ کالا بعد از تخفیف، بدون
              کرایه محاسبه می‌شوند.
            </small>
            {rows.map((r) => (
              <section className="note" key={r.id}>
                <h3>{r.name}</h3>
                <div>
                  {number(r.views)} بازدید · {number(r.qr_views)} از لینک QR
                </div>
                <div>
                  {number(r.purchases)} خرید قطعی · {number(r.units)} واحد
                </div>
                <strong>{number(r.revenue)} تومان</strong>
              </section>
            ))}
          </>
        )
      )}
    </>
  );
}
function description(e: Visit) {
  if (!e.product) return "مشتری واردشده از لینک QR به ویترین آمد.";
  return (
    (e.signed_in ? "مشتری واردشده" : "مشتری مهمان") +
    (e.via_qr ? " از لینک QR" : "") +
    " «" +
    e.product +
    "» را دید."
  );
}
export function Activity({ view }: { view: "live" | "orders" | "stats" }) {
  const [feed, set] = useState<Feed>();
  const [offline, fail] = useState(false);
  useEffect(() => {
    if (view !== "live") return;
    let live = true,
      loading = false;
    async function refresh() {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const data = await api<Feed>("visits/recent");
        if (live) {
          set(data);
          fail(false);
        }
      } catch {
        if (live) fail(true);
      } finally {
        loading = false;
      }
    }
    void refresh();
    const timer = onLive("visit",()=>refresh());
    document.addEventListener("visibilitychange", refresh);
    return () => {
      live = false;
      timer();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [view]);
  return (
    <div className="editor account activity">
      {offline && <p>ارتباط قطع است</p>}
      {view === "live" && feed && !feed.events.length && (
        <p>هنوز بازدید ثبت نشده است.</p>
      )}
      {view === "orders" ? (
        <Orders />
      ) : view === "stats" ? (
        <Stats />
      ) : (
        <>
          <small>۳۰ رویداد آخر · تازه‌سازی هر ۱۰ ثانیه</small>
          {feed?.events.map((v) => (
            <section key={v.id} className="note">
              <small>{date(v.time)}</small>
              <div>{description(v)}</div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
export function ProductQR({
  slug,
  product,
}: {
  slug: string;
  product: Product;
}) {
  const [visible, open] = useState(false);
  const url = "/api/public/stores/" + slug + "/products/" + product.id + "/qr";
  return (
    <>
      <button className="qrButton" onClick={() => open(true)}>
        QR
      </button>
      {visible && (
        <dialog
          className="editor qrDialog"
          ref={(el) => {
            el?.showModal();
          }}
          onClose={() => open(false)}
        >
          <h3>{product.name}</h3>
          <img src={url} alt="کد اسکن محصول" />
          <a download={"product-" + product.id + ".svg"} href={url}>
            دانلود کد محصول
          </a>
          <button className="light" onClick={() => open(false)}>
            بستن ×
          </button>
        </dialog>
      )}
    </>
  );
}
