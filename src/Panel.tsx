import {OrderBell} from "./OrderBell";
import {onLive} from "./live";
import { Loader } from "./Loader";
import { useChatCount } from "./useChatCount";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  CirclePlus,
  Package,
  Layers,
  ShoppingBag,
  Truck,
  TicketPercent,
  PartyPopper,
  Wallet,
  CalendarDays,
  SlidersHorizontal,
  Link2,
  ChartNoAxesCombined,
  Radio,
  Bell,
  MessagesSquare,
  MessageCircle,
  Settings,
  LogOut,
  Menu,
  X,
  Store as Shop,
  ArrowUpLeft,
  Eye,
  Clock3,
  ReceiptText,
  Plus,
  ChevronLeft,
} from "lucide-react";
import { api, number, date, type Store } from "./api";
import "./panel.css";

const pages = {
  home: ["پیشخوان", LayoutDashboard],
  stories: ["استوری‌ها", CirclePlus],
  chats: ["پیام‌های مشتریان", MessageCircle],
  comments: ["نظرات محصولات", MessagesSquare],
  orders: ["سفارش‌ها", ShoppingBag],
  posters: ["پوستر و لینک فروشگاه", Shop],
  counter: ["فروش سریع حضوری", ReceiptText],
  import: ["ورود کالا از اکسل", Package],
  products: ["محصولات", Package],
  bulk: ["ویرایش گروهی محصولات", SlidersHorizontal],
  categories: ["دسته‌بندی‌ها", Layers],
  shipping: ["مدیریت ارسال", Truck],
  festivals: ["جشنواره‌ها", PartyPopper],
  coupons: ["کدهای تخفیف", TicketPercent],
  wallet: ["کیف پول", Wallet],
  payments: ["ارسال لینک پرداخت", Link2],
  subscriptions: ["اشتراک فروشگاه", CalendarDays],
  stats: ["گزارش فروش و بازدید", ChartNoAxesCombined],
  live: ["بازدیدهای اخیر", Radio],
  inbox: ["اعلان‌ها", Bell],
  tickets: ["تیکت‌های پشتیبانی", MessagesSquare],
  settings: ["تنظیمات حساب و فروشگاه", Settings],
} as const;
type Page = keyof typeof pages;
const groups: Partial<Record<Page, string>> = {
  orders: "مدیریت فروشگاه",
  festivals: "تخفیف‌ها",
  wallet: "مالی و گزارش‌ها",
  inbox: "حساب کاربری",
};
function current() {
  const k = location.hash.slice(1).split("/")[0];
  return Object.hasOwn(pages, k) ? (k as Page) : "home";
}
export function Panel({
  store,
  children,
  add,
}: {
  store: Store;
  children: (page: Page, count: (v: number) => void) => ReactNode;
  add: () => void;
}) {
  const [pending,setPending]=useState(0);
  const [today] = useState(() => new Date());
  const [page, set] = useState(current);
  const chatCount = useChatCount("chats", "seller");
  const [unread, count] = useState(0);
  const drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    function change() {
      set(current());
      window.scrollTo(0, 0);
      drawer.current?.close();
    }
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    document.title = pages[page][0] + " | " + store.name;
    if (page === "inbox") return;
    let active = true;
    function refresh() {
      if (!document.hidden)
        void api<{ unread: number }>("announcements?count=1")
          .then((d) => {
            if (active) count(d.unread);
          })
          .catch(() => {});
    }
    refresh();
    const timer = onLive("order comment chat announcement",()=>refresh());
    return () => {
      active = false;
      timer();
    };
  }, [page, store.name]);
  const menu = (
    <nav aria-label="مدیریت فروشگاه">
      <div className="brand">
        <img src="/brand/dokban.svg" width="44" height="44" alt="" />
        دکان‌بان
        <button
          className="mobileOnly"
          aria-label="بستن منو"
          onClick={() => drawer.current?.close()}
        >
          <X />
        </button>
      </div>
      {(Object.keys(pages) as Page[]).map((k) => {
        const [label, Icon] = pages[k];
        return (
          <div key={k}>
            {groups[k] && <small>{groups[k]}</small>}
            <a
              href={"#" + k}
              onClick={() => drawer.current?.close()}
              aria-current={page === k ? "page" : undefined}
            >
              <Icon />
              {label}
              {k==="orders"&&pending>0&&<b>{number(pending)} در انتظار پرداخت</b>}
              {k === "chats" && chatCount > 0 && <b>{number(chatCount)}</b>}
              {k === "inbox" && unread > 0 && <b>{number(unread)}</b>}
            </a>
          </div>
        );
      })}
      <button
        className="signout"
        onClick={async () => {
          try {
            try{
              const reg=await navigator.serviceWorker?.getRegistration();
              const sub=await reg?.pushManager?.getSubscription();
              if(sub){await sub.unsubscribe();await api("orders/push","POST",{endpoint:sub.endpoint,remove:true})}
            }catch{/* Logout must work offline. */}
            await api("auth/logout", "POST");
          } finally {
            sessionStorage.removeItem("seller");
            location.reload();
          }
        }}
      >
        <LogOut />
        خروج از حساب
      </button>
    </nav>
  );
  return (
    <div className="sellerPanel">
      <aside>{menu}</aside>
      <dialog
        className="drawer"
        ref={drawer}
        onClick={(e) => {
          if (e.target === drawer.current) drawer.current?.close();
        }}
      >
        {menu}
      </dialog>
      <div className="workspace">
        <header className="panelBar">
          <button
            className="mobileOnly"
            aria-label="باز کردن منو"
            onClick={() => drawer.current?.showModal()}
          >
            <Menu />
          </button>
          <Shop />
          <strong>{store.name}</strong>
          <a href={"/shop/" + store.slug} target="_blank" rel="noopener">
            ویترین
            <ArrowUpLeft />
          </a>
          <a href="#inbox" aria-label={"اعلان‌ها " + unread}>
            <Bell />
            {unread > 0 && <b>{number(unread)}</b>}
          </a>
        </header>
        <main>
          <OrderBell pending={pending} update={setPending}/>
          <div className="panelTitle">
            <div>
              <h1>{pages[page][0]}</h1>
              <small>
                {today.toLocaleDateString("fa-IR-u-ca-persian", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                  timeZone: "Asia/Tehran",
                })}
              </small>
            </div>
            {(page === "home" || page === "products") && (
              <button onClick={add}>
                <Plus />
                افزودن محصول
              </button>
            )}
          </div>
          <section key={page}>
            {page === "home" ? <Dashboard /> : children(page, count)}
          </section>
        </main>
      </div>
    </div>
  );
}

type Overview = {
  series: { day: string; sales: number; count: number }[];
  views: number;
  pending: number;
  recent: {
    id: number;
    item: string;
    total: number;
    status: "paid" | "cancelled" | "pending";
    created_at: string;
  }[];
  top: { name: string; units: number; sales: number }[];
};
const statuses = {
  paid: "پرداخت شده",
  pending: "در انتظار پرداخت",
  cancelled: "لغو شده",
};
function Dashboard() {
  const [days, range] = useState(7);
  const [data, set] = useState<Overview>();
  const [error, warn] = useState("");
  useEffect(() => {
    let active = true;
    api<Overview>("dashboard/overview?days=" + days)
      .then((d) => {
        if (active) set(d);
      })
      .catch((e) => {
        if (active) warn(e.message);
      });
    return () => {
      active = false;
    };
  }, [days]);
  if (error) return <p role="alert">{error}</p>;
  if (!data) return <Loader label="دریافت آمار فروشگاه" />;
  return (
    <div className="overview">
      <div className="period">
        {[7, 30].map((n) => (
          <button
            key={n}
            aria-pressed={n === days}
            onClick={() => {
              if (n !== days) {
                set(undefined);
                range(n);
              }
            }}
          >
            {number(n)} روز اخیر
          </button>
        ))}
      </div>
      <div className="metrics">
        {(
          [
            [
              "فروش خالص",
              data.series.reduce((s, d) => s + d.sales, 0),
              Wallet,
              "stats",
            ],
            [
              "سفارش پرداخت‌شده",
              data.series.reduce((s, d) => s + d.count, 0),
              ReceiptText,
              "orders",
            ],
            ["بازدید محصولات", data.views, Eye, "stats"],
            ["در انتظار پرداخت", data.pending, Clock3, "orders"],
          ] as const
        ).map(([label, n, Icon, key], i) => (
          <a href={"#" + key} key={label}>
            <span>
              <Icon />
              {label}
            </span>
            <strong>
              {number(n)}{" "}
              <small>{i === 0 ? "تومان" : i === 3 ? "کل سفارش‌ها" : ""}</small>
            </strong>
          </a>
        ))}
      </div>
      <div className="dashSplit">
        <section>
          <div className="dashHead">
            <h2>روند فروش</h2>
            <a href="#stats">
              گزارش کامل <ChevronLeft />
            </a>
          </div>
          <small>تومان • پس از تخفیف و بدون هزینه ارسال</small>
          <Chart series={data.series} />
        </section>
        <section>
          <div className="dashHead">
            <h2>پرفروش‌ترین‌ها</h2>
            <Package />
          </div>
          {data.top.length ? (
            data.top.map((p, i) => (
              <div className="saleLine" key={i}>
                <b>{number(i + 1)}</b>
                <div>
                  {p.name}
                  <small>{number(p.sales)} تومان</small>
                </div>
                <strong>{number(p.units)} عدد</strong>
              </div>
            ))
          ) : (
            <div className="emptyDash">
              <Package />
              در این بازه هنوز محصولی فروخته نشده است.
            </div>
          )}
        </section>
      </div>
      <section>
        <div className="dashHead">
          <h2>آخرین سفارش‌ها</h2>
          <a href="#orders">
            همه سفارش‌ها <ChevronLeft />
          </a>
        </div>
        {data.recent.length ? (
          data.recent.map((o) => (
            <a href="#orders" className="saleLine" key={o.id}>
              <div>
                #{number(o.id)} · {o.item}
                <small>{date(o.created_at)}</small>
              </div>
              <span className={o.status}>{statuses[o.status]}</span>
              <strong>{number(o.total)} تومان</strong>
            </a>
          ))
        ) : (
          <div className="emptyDash">
            <ShoppingBag />
            هنوز سفارشی ثبت نشده است.
          </div>
        )}
      </section>
    </div>
  );
}
function Chart({ series }: { series: Overview["series"] }) {
  const max = Math.max(...series.map((d) => d.sales));
  const [index, pick] = useState(series.length - 1);
  const fmt = (s: string) =>
    new Date(s).toLocaleDateString("fa-IR-u-ca-persian", {
      day: "numeric",
      month: "short",
      timeZone: "Asia/Tehran",
    });
  const point = series[index];
  return (
    <>
      <div className="chartInfo" aria-live="polite">
        {fmt(point.day)} · <strong>{number(point.sales)} تومان</strong> ·{" "}
        {number(point.count)} سفارش
      </div>
      <div className="plot" dir="ltr">
        {!max && <span dir="rtl">در این بازه فروشی ثبت نشده است</span>}
        {series.map((d, i) => (
          <button
            key={d.day}
            aria-label={fmt(d.day) + "، " + number(d.sales) + " تومان"}
            aria-pressed={index === i}
            onMouseEnter={() => pick(i)}
            onClick={() => pick(i)}
            onFocus={() => pick(i)}
          >
            <span style={{ height: (max ? (100 * d.sales) / max : 0) + "%" }} />
          </button>
        ))}
      </div>
      <div className="axis" dir="ltr">
        {series.map((d, i) =>
          series.length === 7 || [0, 7, 14, 21, 29].includes(i) ? (
            <small key={d.day} dir="rtl">
              {fmt(d.day)}
            </small>
          ) : null,
        )}
      </div>
    </>
  );
}
