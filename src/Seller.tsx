import {onLive} from "./live";
import {Counter,ImportCatalog} from "./Counter";
import { ProductChat } from "./ProductChat";
import { Loader } from "./Loader";
import { LoadingLogo } from "./loadingLogo";
import { StoryManager } from "./Stories";
import { CommentInbox } from "./Explore";
import { lazy, Suspense, useEffect, useState } from "react";
const StoreLocation = lazy(() => import("./Nearby").then(m => ({ default: m.StoreLocation })));
import { BulkPrices } from "./BulkPrices";
import { PaymentLinks } from "./PaymentLinks";
import { Subscriptions } from "./Subscriptions";
import { Panel } from "./Panel";
import { Festivals } from "./Festivals";
import { useStoreTheme } from "./theme";
import { StoreColor } from "./StoreColor";
import { Activity } from "./Activity";
import { Account } from "./Account";
import { Commerce } from "./Commerce";
import { Categories } from "./Categories";
import { Editor } from "./Editor";
import { type FormEvent } from "react";
import {
  api,
  type Category,
  digits,

  type Store,
  type Product,
} from "./api";
import {ProductShelf,type ShelfTab} from "./ProductShelf";

function Login() {
  const [mobile, setMobile] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = digits(String(new FormData(e.currentTarget).get("code")));
    setBusy(true);
    setError("");
    try {
      if (sent) {
        const result = await api<{ token: string; has_store: boolean }>(
          "auth/verify-otp",
          "POST",
          { mobile, code },
        );
        if (!result.has_store)
          throw Error("فروشگاهی برای این شماره ثبت نشده است.");
        sessionStorage.setItem("seller", result.token);
        location.reload();
      } else {
        await api("auth/send-otp", "POST", { mobile });
        setSent(true);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="login" onSubmit={submit}>
      <h1>مدیریت فروشگاه</h1>
      <p>
        {sent
          ? "کد پیامک‌شده به " + mobile + " را وارد کنید."
          : "با شماره موبایل مالک فروشگاه وارد شوید."}
      </p>
      {sent ? (
        <label>
          کد ۶ رقمی
          <input
            key="code"
            name="code"
            dir="ltr"
            autoComplete="one-time-code"
            inputMode="numeric"
            autoFocus
            required
            maxLength={6}
          />
        </label>
      ) : (
        <label>
          شماره موبایل
          <input
            type="tel"
            dir="ltr"
            placeholder="09……"
            autoComplete="tel"
            value={mobile}
            required
            maxLength={11}
            onChange={(e) => setMobile(digits(e.target.value))}
          />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy}>
        {busy ? <Loader size="compact" label="ورود به فروشگاه" /> : sent ? "ورود به فروشگاه" : "دریافت کد ورود"}
      </button>
      {sent && (
        <button
          type="button"
          className="light"
          onClick={() => {
            setSent(false);
            setError("");
          }}
        >
          تغییر شماره یا ارسال مجدد
        </button>
      )}
    </form>
  );
}

function Products() {
  const [categories, setCategories] = useState<Category[]>([]);

  function update(list: Category[]) {
    setCategories(list);
    setItems((prev) =>
      prev.map((p) =>
        list.some((c) => c.id === p.category_id)
          ? p
          : { ...p, category_id: null },
      ),
    );
  }
  const [store, setStore] = useState<Store>();
  const theme = useStoreTheme(store);
  const [items, setItems] = useState<Product[]>([]);
  const [editing, edit] = useState<Product | null>();
  const [error, setError] = useState("");
  const [tab,setTab]=useState<ShelfTab>("all");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    api<{ store: Store; store_url?:string }>("store")
      .then(async (result) => {
        if (active) setStore({...result.store,store_url:result.store_url});
        const items = await api<Product[]>("products");
        if (active) setItems(items);
        const list = await api<Category[]>("categories");
        if (active) setCategories(list);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(()=>{
    let live=true;
    async function updateStock(){
      if(document.hidden || !["#products","#counter"].includes(location.hash))return;
      try{
        const list=await api<Product[]>("products");
        if(live)setItems(list);
      }catch{ /* Keep the last snapshot until the next refresh. */ }
    }
    const timer=onLive("order stock status rating",()=>updateStock());
    window.addEventListener("hashchange",updateStock);
    document.addEventListener("visibilitychange",updateStock);
    return ()=>{live=false;timer();window.removeEventListener("hashchange",updateStock);document.removeEventListener("visibilitychange",updateStock)};
  },[]);
  async function change(path: string, method: string, data?: object) {
    setError("");
    setBusy(true);
    try {
      const result=await api<{product?:Product}>(path, method, data);
      edit(undefined);
      setTab(method==="DELETE"?"trash":result.product?.is_available?"published":"draft");
      setItems(await api<Product[]>("products"));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!store) return error ? <main role="alert">{error}</main> : <Loader size="full" label="دریافت فروشگاه" />;
  return (
    <LoadingLogo.Provider value={store.logo_url}>
      <Panel
        store={store}
        add={() => {
          edit(null);
          setError("");
        }}
      >
        {(page, count) => {
          switch (page) {
            case "stories":
              return <StoryManager slug={store.slug} products={items} />;
            case "comments":
              return <CommentInbox />;
            case "chats":
              return (
                <ProductChat
                  initial={
                    /^#chats\/\d+$/.test(location.hash)
                      ? {
                          id: Number(location.hash.split("/")[1]),
                          name: "پاسخ به درخواست مشتری",
                        }
                      : undefined
                  }
                />
              );
            case "categories":
              return <Categories items={categories} changed={update} />;
            case "bulk":
              return <BulkPrices categories={categories} update={setItems} />;
            case "payments":
              return <PaymentLinks />;
            case "subscriptions":
              return <Subscriptions />;
            case "wallet":
            case "inbox":
            case "tickets":
              return <Account tab={page} count={count} />;
            case "shipping":
            case "coupons":
              return <Commerce section={page} />;
            case "festivals":
              return <Festivals products={items} categories={categories} />;
            case "live":
            case "stats":
            case "orders":
              return <Activity view={page} />;
            case "settings":
              return (
                <div className="editor preferences">
                  <StoreLogo current={store.logo_url} saved={url => setStore(prev => prev && {...prev, logo_url: url})} />
                  <StoreColor {...theme} />
                  <Profile store={store} saved={setStore} />
                  <SiteConnection />
                </div>
              );
            case "counter":
              return <Counter items={items} refresh={async()=>setItems(await api<Product[]>("products"))}/>;
            case "import":
              return <ImportCatalog refresh={async()=>setItems(await api<Product[]>("products"))}/>;
            case "posters":
              return <section className="note">
              <h2>دکان‌بان، مغازه‌ات همیشه بازه</h2>
              <p>پوستر هر محل را جداگانه چاپ کنید تا نتیجه اسکن‌های آن در گزارش مشخص شود.</p>
              <div className="chips">{Object.entries({door:"در مغازه",window:"ویترین",queue:"صف فروشگاه"}).map(([key,name])=><a className="button" key={key} href={"/api/poster/"+store.slug+"/"+key} target="_blank" rel="noreferrer">چاپ پوستر {name}</a>)}</div>
              <p>برای اینستاگرام و شبکه‌های اجتماعی</p>
              <input readOnly dir="ltr" value={store.store_url||location.origin+"/shop/"+store.slug} onFocus={e=>e.target.select()}/>
              </section>;
            case "products":
              return <ProductShelf items={items} categories={categories} tab={tab} setTab={setTab} slug={store.slug} edit={p=>{edit(p);setError("")}} refresh={async()=>setItems(await api<Product[]>("products"))}/>;
          }
        }}
      </Panel>
      {editing === undefined ? (
        error && <p role="alert">{error}</p>
      ) : (
        <Editor
          vision={!!store.vision}
          item={editing}
          categories={categories}
          updateCategories={update}
          close={() => {
            edit(undefined);
            setError("");
          }}
          busy={busy}
          change={change}
          error={error}
        />
      )}{" "}
    </LoadingLogo.Provider>
  );
}

export default function Seller() {
  return sessionStorage.getItem("seller") ? <Products /> : <Login />;
}
function StoreLogo({ current, saved }: {
  current?: string | null;
  saved: (url: string) => void;
}) {
  const [file, select] = useState<File>();
  const [preview, show] = useState("");
  const [busy, wait] = useState(false);
  const [notice, tell] = useState("");
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    show(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const src = file ? preview : current;

  return (
    <form onSubmit={async event => {
      event.preventDefault();
      if (!file || busy) return;
      const form = event.currentTarget;
      const data = new FormData();
      data.set("_method", "PUT");
      data.set("logo", file);
      wait(true);
      tell("");
      try {
        const result = await api<{ store: Store }>("store", "POST", data);
        if (!result.store.logo_url) throw new Error("لوگو ذخیره نشد.");
        saved(result.store.logo_url);
        select(undefined);
        form.reset();
        tell("لوگوی فروشگاه ذخیره شد.");
      } catch (error) {
        tell((error as Error).message);
      } finally {
        wait(false);
      }
    }}>
      <h2>لوگوی فروشگاه</h2>
      {src && <img src={src} alt={file ? "پیش‌نمایش لوگو" : "لوگوی فعلی"} width={88} height={88}
        style={{objectFit:"contain",borderRadius:16}} />}
      <label>
        انتخاب لوگوی جدید
        <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy}
          onChange={event => {
            const input = event.currentTarget;
            const next = input.files?.[0];
            tell("");
            if (next && (!["image/png","image/jpeg","image/webp"].includes(next.type) || next.size > 2 * 1024 * 1024)) {
              input.value = "";
              select(undefined);
              tell("تصویر باید JPG، PNG یا WebP و حداکثر ۲ مگابایت باشد.");
              return;
            }
            select(next);
          }} />
        <small>JPG، PNG یا WebP تا ۲ مگابایت</small>
      </label>
      <button disabled={!file || busy}>{busy ? "در حال ذخیره…" : "ذخیره لوگو"}</button>
      {notice && <p role="status">{notice}</p>}
    </form>
  );
}

function Profile({
  store,
  saved,
}: {
  store: Store;
  saved: (s: Store) => void;
}) {
  const [notice, set] = useState("");
  const [saving, wait] = useState(false);
  const [mobile, account] = useState("");
  useEffect(() => {
    api<{ user: { mobile: string } }>("auth/me")
      .then((d) => account(d.user.mobile))
      .catch((e) => set(e.message));
  }, []);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.currentTarget));
        set("");
        wait(true);
        try {
          const result = await api<{ store: Store; store_url?:string }>("store", "PUT", {
            ...data,
            phone: digits(String(data.phone)),
            support_phone:digits(String(data.support_phone||"")),
            business_hours:data.open||data.close?{open:data.open,close:data.close}:null,
            chat_away: data.chat_away === "on",
            chat_sms: data.chat_sms === "on",
          });
          saved({ ...store, ...result.store });
          set("تغییرات ذخیره شد.");
        } catch (err) {
          set((err as Error).message);
        } finally {
          wait(false);
        }
      }}
    >
      <h2>اطلاعات فروشگاه</h2>
      {mobile && (
        <small>
          شماره ورود به حساب · <bdi>{mobile}</bdi>
        </small>
      )}
      <label>
        نام فروشگاه
        <input name="name" required maxLength={150} defaultValue={store.name} />
      </label>
      <label>
        تلفن عمومی فروشگاه
        <input
          name="phone"
          type="tel"
          dir="ltr"
          required
          defaultValue={store.phone}
        />
      </label>
      <label>
        توضیحات
        <textarea
          name="description"
          maxLength={1000}
          defaultValue={store.description ?? ""}
        />
      </label>
      <label>
        نشانی
        <textarea
          name="address"
          maxLength={1000}
          defaultValue={store.address ?? ""}
        />
      </label>
      <div className="pair"><label>آغاز کار روزانه<input type="time" name="open" defaultValue={store.hours?.open}/></label>
      <label>پایان کار روزانه<input type="time" name="close" defaultValue={store.hours?.close}/></label></div>
      <label>زمان و محدوده ارسال رایگان<textarea name="delivery_note" defaultValue={store.delivery_note??""} maxLength={400} placeholder="مثلاً در کاشان با هماهنگی تلفنی"/></label>
      <label>شرایط تعویض و مرجوعی<textarea name="return_policy" defaultValue={store.return_policy??""} maxLength={700}/></label>
      <label>شماره پشتیبانی فروشگاه<input name="support_phone" dir="ltr" type="tel" defaultValue={store.support_phone??""} maxLength={11}/></label>
      <Suspense fallback={<Loader label="دریافت تنظیمات موقعیت" />}>
        <StoreLocation url={store.map_url} />
      </Suspense>
      <h2>درخواست مشتریان</h2>
      <label>
        <input
          type="checkbox"
          name="chat_away"
          defaultChecked={!!store.chat_away}
        />
        مغازه بسته است یا فعلاً پاسخ‌گو نیستم
      </label>
      <small>
        وقتی پنل را ترک می‌کنید، پیام مشتری به‌طور خودکار در بخش اعلان‌ها ثبت
        می‌شود. با روشن کردن این گزینه حتی هنگام حضور در پنل هم اعلان می‌گیرید.
        خرید همچنان فعال است.
      </small>
      <label>
        <input
          type="checkbox"
          name="chat_sms"
          defaultChecked={!!store.chat_sms}
        />
        ارسال خلاصه درخواست به شماره ورود من با پیامک
      </label>
      {!store.chat_sms_ready && (
        <small>
          ارسال پیامک پس از تنظیم خط پیامکی توسط مدیر فعال خواهد شد.
        </small>
      )}
      <button disabled={saving}>ذخیره تغییرات</button>
      <p role="status">{notice}</p>
    </form>
  );
}

function SiteConnection() {
  const [status, setStatus] = useState<{
    connected: boolean;
    site_url: string | null;
    connected_at: string | null;
    last_seen_at: string | null;
  } | null>(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");

  async function refresh() {
    try {
      const result = await api<typeof status>("woocommerce/status");
      setStatus(result);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "خطا در دریافت وضعیت اتصال");
    }
  }

  useEffect(() => { void refresh(); }, []);

  async function createCode() {
    setLoading(true);
    setNotice("");
    try {
      const result = await api<{code:string}>("woocommerce/pairing-code", "POST");
      setCode(result.code);
      setNotice("کد اتصال با موفقیت ساخته شد و تا ۱۰ دقیقه اعتبار دارد.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "ساخت کد اتصال ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  async function disconnect() {
    if (!window.confirm("از قطع اتصال سایت مطمئن هستید؟")) return;
    setLoading(true);
    setNotice("");
    try {
      await api("woocommerce/disconnect", "DELETE");
      setCode("");
      await refresh();
      setNotice("اتصال سایت قطع شد.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "قطع اتصال ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section style={{background:"#fff",border:"1px solid #e5e7eb",borderRadius:16,padding:20,marginTop:20}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
        <div>
          <h3 style={{margin:"0 0 7px",fontSize:18}}>سایت من</h3>
          <p style={{margin:0,color:"#64748b",fontSize:13}}>اتصال سایت وردپرسی و ووکامرس به دکان‌بان</p>
        </div>
        <span style={{background:status?.connected?"#dcfce7":"#f1f5f9",color:status?.connected?"#15803d":"#64748b",padding:"6px 12px",borderRadius:20,fontSize:12}}>
          {status?.connected ? "متصل است" : "متصل نیست"}
        </span>
      </div>

      {status?.connected ? (
        <div style={{marginTop:18}}>
          <p style={{fontSize:13,color:"#64748b"}}>آدرس سایت متصل‌شده</p>
          <a href={status.site_url || "#"} target="_blank" rel="noreferrer" dir="ltr" style={{wordBreak:"break-all",color:"#008f70"}}>{status.site_url}</a>
          <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:18}}>
            <button type="button" disabled={loading} onClick={() => void refresh()} style={{padding:"10px 16px",borderRadius:9,border:"1px solid #ddd",background:"#fff",cursor:"pointer"}}>بررسی اتصال</button>
            <button type="button" disabled={loading} onClick={() => void disconnect()} style={{padding:"10px 16px",borderRadius:9,border:0,background:"#fee2e2",color:"#b91c1c",cursor:"pointer"}}>قطع اتصال</button>
          </div>
        </div>
      ) : (
        <div style={{marginTop:18}}>
          <p style={{fontSize:13,lineHeight:2,color:"#475569"}}>ابتدا افزونه «اتصال دکان‌بان» را در وردپرس نصب و فعال کن. سپس کد اتصال را دریافت کرده و در تنظیمات همان افزونه وارد کن.</p>
          <button type="button" disabled={loading} onClick={() => void createCode()} style={{padding:"11px 18px",borderRadius:9,border:0,background:"#00b894",color:"#fff",fontWeight:600,cursor:"pointer"}}>
            {loading ? "لطفاً صبر کنید..." : "دریافت کد اتصال"}
          </button>
          {code && (
            <div style={{marginTop:16,padding:16,background:"#f0fdf9",borderRadius:12}}>
              <p style={{margin:"0 0 10px",fontSize:13}}>کد اتصال ۱۰ دقیقه اعتبار دارد:</p>
              <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
                <strong dir="ltr" style={{fontSize:25,letterSpacing:4,color:"#047857"}}>{code}</strong>
                <button type="button" onClick={() => { void navigator.clipboard.writeText(code); setNotice("کد کپی شد."); }} style={{padding:"8px 12px",borderRadius:8,border:"1px solid #a7f3d0",background:"#fff",cursor:"pointer"}}>کپی کد</button>
              </div>
            </div>
          )}
        </div>
      )}
      {notice && <p role="status" style={{margin:"14px 0 0",fontSize:13,color:"#475569"}}>{notice}</p>}
    </section>
  );
}