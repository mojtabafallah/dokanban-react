import {CustomerLogout} from "./Customer";
import {SavedOrders} from "./Receipts";
import {onLive} from "./live";
import { Loader } from "./Loader";
import { CustomerWallet } from "./CustomerWallet";
import { useEffect, useState } from "react";
import { Package, RefreshCw, X, UserRound } from "lucide-react";
import { api, date, number, digits } from "./api";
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
  openSection?: "profile" | "wallet" | null;
  onOpenSectionHandled?: () => void;
};
export function BuyerOrders({
  slug, token, login, phone, tracking, track, openSection, onOpenSectionHandled,
}: Props) {
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountSection, setAccountSection] = useState<"profile" | "wallet">("profile");

  useEffect(() => {
    if (!openSection) return;
    setAccountSection(openSection);
    setAccountOpen(true);
    onOpenSectionHandled?.();
  }, [openSection, onOpenSectionHandled]);
  return (
    <>
      <button className="light chatEntry" onClick={() => track(0)}>
        <Package size={19} />
        سفارش‌های من
      </button>
      <button className="light chatEntry" onClick={() => { setAccountSection("profile"); setAccountOpen(true); }}>
        <UserRound size={19} />
        حساب کاربری
      </button>
      {accountOpen && (
        <CustomerAccount close={() => setAccountOpen(false)} login={login} slug={slug} token={token} phone={phone} initialSection={accountSection} />
      )}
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
type AccountTab = "profile" | "wallet";

function CustomerAccount({
  close, login, slug, token: initialToken, phone: storePhone, initialSection,
}: {
  close: () => void;
  login: (token: string) => void;
  slug: string;
  token: string;
  phone: string;
  initialSection: AccountTab;
}) {
  const [token, setToken] = useState(initialToken);
  const [tab, setTab] = useState<AccountTab>(initialSection);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [profileMobile, setProfileMobile] = useState(storePhone || "");
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");

  useEffect(() => { setTab(initialSection); }, [initialSection]);

  useEffect(() => {
    if (!token) {
      setProfileLoading(false);
      return;
    }
    let active = true;
    api<{ name?: string | null; mobile?: string }>(
      "user", "GET", undefined, "buyer",
    ).then((user) => {
      if (!active) return;
      const parts = (user.name || "").trim().split(/\s+/).filter(Boolean);
      setFirstName(parts.shift() || "");
      setLastName(parts.join(" "));
      setProfileMobile(user.mobile || storePhone || "");
    }).catch((err) => {
      if (active) setProfileError(err instanceof Error ? err.message : "دریافت اطلاعات حساب ناموفق بود.");
    }).finally(() => {
      if (active) setProfileLoading(false);
    });
    return () => { active = false; };
  }, [token, storePhone]);

  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProfileBusy(true);
    setProfileError("");
    setProfileMessage("");
    try {
      await api("user/customer-profile", "PATCH", {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
      }, "buyer");
      setProfileMessage("اطلاعات حساب کاربری ذخیره شد.");
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "ذخیره اطلاعات انجام نشد.");
    } finally {
      setProfileBusy(false);
    }
  }
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      if (!sent) {
        await api("auth/send-otp", "POST", { mobile: phone }, "buyer");
        setSent(true);
        return;
      }
      const result = await api<{ token: string }>(
        "auth/customer/register",
        "POST",
        {
          mobile: phone,
          code: digits(String(form.get("code") || "")),
          first_name: String(form.get("first_name") || "").trim(),
          last_name: String(form.get("last_name") || "").trim(),
        },
        "buyer",
      );
      sessionStorage.setItem("buyer", result.token);
      login(result.token);
      setToken(result.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ثبت‌نام انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      className="cartSheet buyerOrders customerAccount customerDashboard"
      aria-label="حساب کاربری"
      ref={(el) => { if (el && !el.open) el.showModal(); }}
      onCancel={close}
    >
      <header>
        <h2>حساب کاربری</h2>
        <button className="light" type="button" onClick={close} aria-label="بستن">
          <X size={18} />
        </button>
      </header>

      {!token ? (
        <>
          <p>برای ساخت حساب کاربری، شماره موبایل خود را تأیید و نام و نام خانوادگی‌تان را وارد کنید.</p>
          <form className="customerAccountForm" onSubmit={submit}>
            <label>
              شماره موبایل
              <input
                type="tel" dir="ltr" value={phone}
                onChange={(e) => setPhone(digits(e.target.value))}
                placeholder="09xxxxxxxxx" pattern="09[0-9]{9}"
                maxLength={11} required disabled={sent}
              />
            </label>
            {sent && <>
              <label>کد پیامک‌شده
                <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required />
              </label>
              <label>نام
                <input name="first_name" autoComplete="given-name" required minLength={2} maxLength={80} />
              </label>
              <label>نام خانوادگی
                <input name="last_name" autoComplete="family-name" required minLength={2} maxLength={80} />
              </label>
            </>}
            {error && <p role="alert">{error}</p>}
            <button type="submit" disabled={busy}>
              {busy ? "لطفاً صبر کنید..." : sent ? "ساخت حساب کاربری" : "دریافت کد تأیید"}
            </button>
            {sent && <button type="button" className="light" disabled={busy}
              onClick={() => { setSent(false); setError(""); }}>
              تغییر شماره موبایل
            </button>}
          </form>
        </>
      ) : (
        <>
          <nav className="accountTabs" aria-label="بخش‌های حساب کاربری">
            <button className={tab === "profile" ? "active" : ""} onClick={() => setTab("profile")}>حساب کاربری</button>
            <button className={tab === "wallet" ? "active" : ""} onClick={() => setTab("wallet")}>کیف پول</button>
          </nav>
          <div className="accountPanel">
            {tab === "profile" && (
              <form className="customerProfileForm" onSubmit={saveProfile}>
                {profileLoading ? <p>در حال دریافت اطلاعات...</p> : <>
                  <label>نام
                    <input value={firstName} onChange={(e) => setFirstName(e.target.value)} required minLength={2} maxLength={80} />
                  </label>
                  <label>نام خانوادگی
                    <input value={lastName} onChange={(e) => setLastName(e.target.value)} required minLength={2} maxLength={80} />
                  </label>
                  <label>شماره موبایل
                    <input value={profileMobile} readOnly dir="ltr" />
                  </label>
                  {profileError && <p role="alert">{profileError}</p>}
                  {profileMessage && <p role="status">{profileMessage}</p>}
                  <button type="submit" disabled={profileBusy}>
                    {profileBusy ? "در حال ذخیره..." : "ذخیره تغییرات"}
                  </button>
                </>}
              </form>
            )}
            {tab === "profile" && <CustomerLogout login={login}/> }
            {tab === "wallet" && <CustomerWallet slug={slug} />}
          </div>
        </>
      )}
    </dialog>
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
