import {Counter,ImportCatalog} from "./Counter";
import { ProductChat } from "./ProductChat";
import { Loader } from "./Loader";
import { LoadingLogo } from "./loadingLogo";
import { StoryManager } from "./Stories";
import { CommentInbox } from "./Explore";
import { lazy, Suspense } from "react";
const StoreLocation = lazy(() => import("./Nearby").then(m => ({ default: m.StoreLocation })));
import { BulkPrices } from "./BulkPrices";
import { PaymentLinks } from "./PaymentLinks";
import { Subscriptions } from "./Subscriptions";
import { Panel } from "./Panel";
import { Festivals } from "./Festivals";
import { useStoreTheme } from "./theme";
import { StoreColor } from "./StoreColor";
import { Activity, ProductQR } from "./Activity";
import { Account } from "./Account";
import { Commerce } from "./Commerce";
import { Categories } from "./Categories";
import { Editor } from "./Editor";
import { useEffect, useState, type FormEvent } from "react";
import {
  api,
  type Category,
  digits,
  number,
  type Store,
  type Product,
} from "./api";
import { Photo } from "./Photo";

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
  const [query, search] = useState("");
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
    const timer=setInterval(updateStock,30000);
    window.addEventListener("hashchange",updateStock);
    document.addEventListener("visibilitychange",updateStock);
    return ()=>{live=false;clearInterval(timer);window.removeEventListener("hashchange",updateStock);document.removeEventListener("visibilitychange",updateStock)};
  },[]);
  async function change(path: string, method: string, data?: object) {
    setError("");
    setBusy(true);
    try {
      await api(path, method, data);
      edit(undefined);
      search("");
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
                  <StoreColor {...theme} />
                  <Profile store={store} saved={setStore} />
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
              return (
                <>
                  <input
                    type="search"
                    value={query}
                    placeholder="جستجوی محصول"
                    onChange={(e) => search(e.target.value)}
                  />
                  {!items.length && !error && (
                    <p>اولین محصول را با نام، قیمت و تعداد ثبت کنید.</p>
                  )}
                  {items
                    .filter((p) => p.name.includes(query.trim()) || p.barcode?.includes(digits(query.trim())) || p.variants.some(v=>v.sku?.includes(digits(query.trim()))))
                    .map((p) => (
                      <article key={p.id} className="row">
                        <Photo item={p} />
                        <div>
                          <strong>{p.name}</strong>
                          {p.is_available && (
                            <ProductQR slug={store.slug} product={p} />
                          )}{" "}
                          <small>
                            {
                              categories.find((c) => c.id === p.category_id)
                                ?.name
                            }{" "}
                            {p.variants.length
                              ? number(p.variants.length) + " تنوع"
                              : ""}
                          </small>
                          <div>
                            {number(p.price)} تومان
                            <div className="stockSummary">
                              <span>انبار {number(p.stock)}</span>
                              <span className={p.reserved?"heldUnits":""}>رزرو شده {number(p.reserved??0)}</span>
                              <strong>قابل فروش {number(Math.max(0,p.stock-(p.reserved??0)))}</strong>
                            </div>
                            {!!p.reserved && <>
                              {p.variants.filter(v=>v.reserved).map(v=><small key={v.id}>{Object.values(v.options).join(" · ")} · {number(v.reserved!)} عدد رزرو شده</small>)}
                              <a href="#orders">مشاهده سفارش‌های رزرو شده</a>
                            </>}
                          </div>
                          {!p.is_available && <small>پنهان از ویترین</small>}
                        </div>
                        <button
                          className="light"
                          onClick={() => {
                            edit(p);
                            setError("");
                          }}
                        >
                          ویرایش
                        </button>
                        <button className="light" onClick={()=>{setError("");edit({...p,id:0,sale_price:null,sale_ends_at:null,sale_starts_at:null,barcode:null,name:p.name+" (کپی)",stock:0,images:[],is_available:false,variants:p.variants.map(v=>({...v,id:0,stock:0,sku:null,photo:null,sale_price:null,sale_ends_at:null,sale_starts_at:null}))})}}>کپی</button>
                      </article>
                    ))}
                </>
              );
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
