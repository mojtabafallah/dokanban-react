import {Sheet} from "./Sheet";
import {FavoritesList,Score,Stars} from "./Customer";
import {usePriceTools} from "./PriceTools";
import {onLive} from "./live";
import {ReceiptNotice} from "./Receipts";
import { Menu, Wallet, UserRound, Package, Heart, History, LayoutGrid } from "lucide-react";
import { MobileDock } from "./MobileDock";
import { BuyerOrders } from "./BuyerOrders";
import { Loader } from "./Loader";
import { LoadingLogo } from "./loadingLogo";
import { StoryStrip } from "./Stories";
import { ChatLogin, ProductChat } from "./ProductChat";
import { useFavorites } from "./useFavorites";
import { Bookmark, Compass, MapPin } from "lucide-react";
import { useProductSocial } from "./useProductSocial";
import { lazy, Suspense } from "react";
const Nearby = lazy(() => import("./Nearby"));
import { Explore } from "./Explore";
import { useFollowing } from "./useFollowing";
import { useChatCount } from "./useChatCount";
import { MessageCircle, MessageSquarePlus, Search, ChevronLeft, X } from "lucide-react";
import "./storefront.css";
import { useCart } from "./cart";
import { ShoppingBag } from "lucide-react";
import { SaleCountdown } from "./SaleCountdown";
import { syncClock, serverTime } from "./saleClock";
import { VariantColors } from "./VariantColors";
import { colorName } from "./colors";
import { Phone, Store as StoreIcon, RefreshCw } from "lucide-react";
import { Pay } from "./Pay";
import type { Offer } from "./Festivals";
import { saving } from "./saving";
import { date } from "./api";
import { useStoreTheme } from "./theme";
import { Buy, type Shipping } from "./Buy";
import { useEffect, useState, useRef, useMemo } from "react";
import { indexCatalog, searchCatalog, normalizeSearch } from "./catalogSearch";
import {
  api,
  imageUrl,
  number,
  type Category,
  type Product,
  type Store,
} from "./api";
import Seller from "./Seller";

import { Photo } from "./Photo";
const queryParams = new URLSearchParams(location.search);
const viaQR = queryParams.get("source") === "qr";
const journey = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2,"0")).join("");
function visit(slug: string, product_id?: number, kind = product_id ? "view" : queryParams.has("product") ? "product_qr" : "scan", term?:string) {
  const buyer = sessionStorage.getItem("buyer");
  void fetch("/api/public/stores/" + encodeURIComponent(slug) + "/visits", {
    method: "POST",
    credentials: "omit",
    keepalive: true,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(buyer ? { Authorization: "Bearer " + buyer } : {}),
    },
    body: JSON.stringify({ product_id, via_qr: viaQR, journey, kind, term, campaign: ["door","window","queue"].includes(queryParams.get("campaign")??"") ? queryParams.get("campaign") : null }),
  }).catch(() => {});
}
function Shop({ slug }: { slug: string }) {
  const cart = useCart(slug);
  const [tracking, track] = useState<number | null>(null);
  const [loginOpen, showLogin] = useState(false);
  const shopMenu = useRef<HTMLDialogElement>(null);
  const [accountShortcut, setAccountShortcut] = useState<"profile" | "wallet" | null>(null);
  const [buyer, login] = useState(sessionStorage.getItem("buyer") || "");
  const follows = useFollowing(buyer, login);
  const [chat, openChat] = useState<{ id: number; name: string; draft?: string } | null>();
  const unread = useChatCount(
    "shops/" + encodeURIComponent(slug) + (buyer ? "/chats" : "/guest/chats"),
    "buyer",
  );
  const [data, setData] = useState<{
    store: Store;
    expired: boolean;
    valid_for?: number;
    server_time?: string;
    refresh_at?: string;
    products: Product[];
    festivals: Offer[];
    next_start: string | null;
    categories: Category[];
    gateway?: boolean; shipping_methods: Shipping[];
  }>();
  useStoreTheme(data?.store);
  const favorites = useFavorites(buyer);
  const social = useProductSocial(buyer, (id, likes) => {
    setData(prev => prev && ({
      ...prev,
      products: prev.products.map(p => p.id === id ? { ...p, likes } : p),
    }));
  });
  const pricing=usePriceTools();
  const [section,browse]=useState("all");
  const historyKey="views:"+slug;
  const [recent,setRecent]=useState<number[]>(()=>{try{return JSON.parse(localStorage.getItem(historyKey)??"[]")}catch{return []}});
  const [savedOnly, showSaved] = useState(false);
  const [error, setError] = useState("");
  const entered = useRef(false);
  const opened = useRef(false);
  const [query, search] = useState("");
  const [cat, filter] = useState(0);
  const [selection, pick] = useState<Product["variants"][number]>();
  const [photo, select] = useState(0);
  const [chosen,setChosen]=useState<Product>();
  const detail = data?.products.find((p) => p.id === chosen?.id);
  function show(product:Product|undefined){
    setChosen(product);
    if(!product)return;
    const id=product.id;
    setRecent(prev=>[id,...prev.filter(n=>n!==id)].slice(0,40));
  }
  useEffect(()=>{try{localStorage.setItem(historyKey,JSON.stringify(recent))}catch{/* private mode */}},[historyKey,recent]);
  const variant = detail?.variants.find((v) => v.id === selection?.id);
  const [expanded, expand] = useState<number>();
  const [revision, refresh] = useState(0);
  useEffect(()=>onLive('stock',()=>refresh(n=>n+1)),[]);
  useEffect(() => {
    if (!data) return;
    const next = Math.min(
      data.refresh_at ? Date.parse(data.refresh_at) : Infinity,
      ...data.festivals.map((f) => Date.parse(f.ends_at)),
      data.next_start ? Date.parse(data.next_start) : Infinity,
    );
    const delay = Math.min(
      data.expired ? 30000 : (data.valid_for ?? 2147483) * 1000,
      Math.max(500, next - serverTime() + 50),
    );
    const update = () => refresh((n) => n + 1);
    const timer = setTimeout(
      update,
      Math.min(2147483647, error ? 10000 : delay),
    );
    function resume() {
      if (!document.hidden && serverTime() >= next) update();
    }
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [data, error]);
  useEffect(() => {
    let active = true;
    api<{
      store: Store;
      expired: boolean;
      valid_for?: number;
      server_time?: string;
      refresh_at?: string;
      products: Product[];
      festivals: Offer[];
      next_start: string | null;
      categories: Category[];
      gateway?: boolean; shipping_methods: Shipping[];
    }>("public/stores/" + encodeURIComponent(slug))
      .then((result) => {
        if (!active) return;
        setError("");
        syncClock(result.server_time);
        setData(result);
        document.title = result.store.name;
        if (!entered.current) {
          entered.current = true;
          if (viaQR) visit(slug);
        }
        if (!result.expired && !opened.current) {
          opened.current = true;
          const product = result.products.find(
            (p) => p.id === Number(queryParams.get("product")),
          );
          if (product) {
            show(product);
            const first =
              product.variants.find(v=>v.stock && v.id===Number(queryParams.get("variant"))) ?? product.variants.find((v) => v.stock) ?? product.variants[0];
            pick(first);
            select(first?.photo ? first.photo - 1 : 0);
            visit(slug, product.id);
          }
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [slug, revision]);
  const catalog = useMemo(() => data ? indexCatalog(data.products, data.categories) : [], [data]);
  const scoped=useMemo(()=>{
    return catalog.map(entry=>({...entry,variants:entry.variants.filter(({variant})=>{
      const price=variant?.price??entry.product.price;
      const original=variant?variant.original_price:entry.product.discount_price;
      return (!pricing.min||price>=+pricing.min)&&(!pricing.max||price<=+pricing.max)&&(section!=="sale"||Number(original)>price);
    }).sort((a,b)=>(pricing.sort==="high"?-1:1)*((a.variant?.price??0)-(b.variant?.price??0)))}))
    .filter(entry=>entry.variants.length&&(section!=="recent"||recent.includes(entry.product.id)));
  },[catalog,pricing.min,pricing.max,pricing.sort,recent,section]);
  const matches = useMemo(() => searchCatalog(scoped, query, cat), [scoped, query, cat]);
  const lastMiss = useRef("");
  useEffect(() => {
    const term = query.trim();
    const key = normalizeSearch(term);
    if (!key) lastMiss.current = "";
    if (section!=="all"||pricing.active||!data || data.expired || key.length < 2 || lastMiss.current === key) return;
    const timer = setTimeout(() => {
      lastMiss.current = key;
      visit(slug, undefined, matches.missed ? "miss" : matches.results.some(r=>r.available) ? "search" : "unavailable", term);
      if (!matches.missed) return;
      void api("public/stores/" + encodeURIComponent(slug) + "/search-misses", "POST", { term }, "buyer")
        .catch(() => { lastMiss.current = ""; });
    }, 850);
    return () => clearTimeout(timer);
  }, [slug, data, matches, query,section,pricing.active]);
  if (!data) return error ? <p role="alert">{error}</p> : <Loader size="full" label="دریافت ویترین" />;
  const { store, products } = data;
  const historyEntry = (
    <BuyerOrders
      slug={slug}
      token={buyer}
      login={login}
      phone={store.mobile}
      tracking={tracking}
      track={track}      openSection={accountShortcut}
      onOpenSectionHandled={() => setAccountShortcut(null)}
    />
  );
  if (data.expired)
    return (
      <article className="closedShop">
        {store.logo ? (
          <img src={imageUrl(store.logo)} alt="" />
        ) : (
          <StoreIcon size={42} />
        )}
        <strong>{store.name}</strong>
        {historyEntry}
        <h1>اشتراک این فروشگاه به پایان رسیده است</h1>
        <p>
          برای خرید، با فروشنده تماس بگیرید و از او بخواهید اشتراک فروشگاه را
          تمدید کند.
        </p>
        {store.mobile && (
          <a className="button" href={"tel:" + store.mobile}>
            <Phone size={19} />
            تماس با فروشنده <bdi>{store.mobile}</bdi>
          </a>
        )}
        <button className="light" onClick={() => refresh((n) => n + 1)}>
          <RefreshCw size={17} />
          بررسی مجدد اشتراک
        </button>
        {error && <p role="alert">{error}</p>}
      </article>
    );
  function filtered(rows:typeof matches.results){
    return rows.slice().sort((a,b)=>Number(b.available)-Number(a.available)||pricing.compare({...a.product,price:a.variant?.price??a.product.price},{...b.product,price:b.variant?.price??b.product.price})||(section==="recent"?recent.indexOf(a.product.id)-recent.indexOf(b.product.id):0));
  }
  const items=filtered(matches.results);
  const suggestions=filtered(matches.suggestions);
  const unavailable = !!query.trim() && items.length > 0 && !items.some(r => r.available);
  function requestStock(term: string) {
    show(undefined);
    openChat({
      id: 0,
      name: "درخواست موجودی",
      draft: "سلام، دنبال «" + term + "» هستم. لطفاً وقتی موجود شد همین‌جا به من خبر بدهید.",
    });
  }
  function bookmark(p: Product) {
    const saved = favorites.saved.has(p.id);
    return (
      <button
        className="saveProduct"
        aria-label={(saved ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها") + "، " + p.name}
        aria-pressed={saved}
        disabled={favorites.busy || !!favorites.error}
        onClick={() => favorites.toggle(p.id,slug)}
      >
        <Bookmark size={21} fill={saved ? "currentColor" : "none"} />
      </button>
    );
  }
  const saveError = favorites.error && (
    <p role="alert">{favorites.error} <button className="light" onClick={favorites.reload}>تلاش مجدد</button></p>
  );
  function inStock(p: Product) {
    return p.variants.length ? p.variants.some(v => v.stock > 0) : p.stock > 0;
  }
  function availableFirst(a: Product, b: Product) {
    return Number(inStock(b)) - Number(inStock(a));
  }
  function card(p: Product, matched?: Product["variants"][number]) {
    const held = (matched??p).reserved??0;
    const available = matched ? matched.stock > 0 : inStock(p);
    const original = matched ? matched.original_price : p.discount_price;
    const until = matched ? matched.special_until : p.special_until;
    return (
      <div className="productTile" data-sold-out={!available && !held} data-held={!available && !!held} key={p.id}>
      <button
        className="card"
        onClick={() => {
          const first = matched ?? p.variants.find((v) => v.stock) ?? p.variants[0];
          if(!available){const term=[p.name,...Object.values(matched?.options??{})].join(" ");visit(slug,p.id,"unavailable",term.slice(0,120));requestStock(term);return}
          pick(first);
          select(first?.photo ? first.photo - 1 : 0);
          show(p);
          visit(slug, p.id);
        }}
      >
        <Photo item={p} index={(matched?.photo ?? 1) - 1} />
        <strong>{p.name}</strong>
        {!!p.rating_count&&<Score item={p}/>}
        {available && !!original && <del>{number(original)}</del>}
        {available && until && <SaleCountdown compact until={until} />}
        <span className="shopPrice">
          {available
            ? (!matched && p.variants.length ? "از " : "") + number(matched?.price ?? p.price) + " تومان"
            : held ? "رزرو شده" : "ناموجود"}
          <ChevronLeft size={18} aria-hidden />
        </span>
      </button>
      {bookmark(p)}
      {social.actions(p)}
      </div>
    );
  }
  return (
    <LoadingLogo.Provider value={store.logo ? imageUrl(store.logo) : null}>
      <div className="brand">
        <button type="button" className="shopMore" aria-label={unread ? "منوی فروشگاه، " + number(unread) + " پیام خوانده‌نشده" : "منوی فروشگاه"} aria-haspopup="dialog" onClick={() => shopMenu.current?.showModal()}>
          <Menu size={24} aria-hidden="true"/>
          {unread > 0 && <b>{number(unread)}</b>}
        </button>
        <img src="/brand/dokban.svg" width="44" height="44" alt="دکان‌بان" /><span>دکان‌بان</span></div>
      {chat !== undefined && (
        <ProductChat
          slug={slug}
          initial={chat ?? undefined}
          close={() => openChat(undefined)}
          token={buyer}
        />
      )}
      <Buy
        track={track}
        token={buyer}
        login={login}
        cart={cart}
        slug={slug}
        journey={journey} gateway={!!data.gateway}
        methods={data.shipping_methods ?? []}
        products={products}
        phone={store.mobile}
      />
      {loginOpen && <Sheet title="ورود مشتری" close={() => showLogin(false)}>
        <ChatLogin purpose="account" login={token => { login(token); showLogin(false) }}/>
      </Sheet>}
      <MobileDock page="shop" from={slug} query={query} onSearch={term => { showSaved(false); filter(0); search(term) }} shop={{
        count: cart.count, cart: () => cart.show(true), menu: shopMenu,

        actions: [
          [Wallet, "کیف پول", () => setAccountShortcut("wallet")],
          [UserRound, buyer ? "حساب من" : "ورود مشتری", () => buyer ? setAccountShortcut("profile") : showLogin(true)],
          [MessageSquarePlus, "ثبت درخواست", () => openChat({id:0,name:"ثبت درخواست از فروشگاه"})],
          [MessageCircle, "گفت‌وگوها" + (unread ? " (" + number(unread) + ")" : ""), () => openChat(null)],
          [Package, "سفارش‌های من", () => track(0)],
          [Heart, "علاقه‌مندی‌ها", () => {showSaved(true); document.getElementById("collection")?.scrollIntoView()}],
          [History, "بازدیدهای اخیر",()=>{showSaved(false);browse("recent");search("");filter(0);document.getElementById("collection")?.scrollIntoView()}],
          [LayoutGrid, "همه محصولات", () => {browse("all");showSaved(false); search(""); filter(0); window.scrollTo(0,0)}],
        ],
      }} />
      <ReceiptNotice slug={slug} open={()=>track(0)}/>
      <header className="hero">
        <div className="shopProfile">
        {store.logo ? <img src={imageUrl(store.logo)} alt="" /> : <StoreIcon size={34} />}
        <div className="shopIdentity">
          <h1>{store.name}</h1>{store.verified&&<small>✓ هویت فروشگاه تأیید شده</small>}
          {follows.button(slug, store.name)}
        </div>
        {store.mobile && (
          <a className="button shopPhone" aria-label="تماس با فروشنده" href={"tel:" + store.mobile}>
            <Phone size={17} /> تماس<span> با فروشنده</span>
          </a>
        )}
        </div>
        {(store.description || store.address) && (
          <div className="shopInfo">{store.description}<div>{store.address}</div></div>
        )}
        <button
          className="chatEntry"
          onClick={() => openChat({ id: 0, name: "ثبت درخواست از فروشگاه" })}
        >
          <MessageSquarePlus size={19} />
          ثبت درخواست
        </button>
        {historyEntry}
        <button className="light chatEntry" onClick={() => openChat(null)}>
          <MessageCircle size={19} />
          گفت‌وگوهای من{unread > 0 && <b>{number(unread)}</b>}
        </button>
        <a className="button chatEntry discoverLink" href={"/explore?from=" + encodeURIComponent(slug)}>
          <Compass size={20} /> اکسپلور
        </a>
        <a className="button chatEntry discoverLink" href={"/nearby?from=" + encodeURIComponent(slug)}>
          <MapPin size={20} /> اطراف من
        </a>
      </header>
      <details className="shopPolicies"><summary>ارسال رایگان، تعویض و پشتیبانی</summary>
        {store.business_hours?.open && <p>ساعت کار روزانه از {store.business_hours.open} تا {store.business_hours.close}</p>}
        <p>{store.delivery_note || "ارسال رایگان با هماهنگی فروشنده"}</p>
        <p>{store.return_policy || "برای اطلاع از شرایط تعویض و مرجوعی پیش از خرید با فروشنده هماهنگ کنید."}</p>
        <a href={"tel:"+(store.support_phone||store.mobile)}>تماس با فروشگاه</a>
      </details>
      {follows.feedback}
      <StoryStrip slug={slug} />
      {store.chat_away && (
        <p className="chatHint">
          فروشنده فعلاً در دسترس نیست. درخواستتان را ثبت کنید و پاسخ را در
          «گفت‌وگوهای من» ببینید.
        </p>
      )}
      {store.announcement && <p>{store.announcement}</p>}
      {!savedOnly && section==="all" && !query.trim() && data.festivals.map((f) => {
        const collection = products.filter((p) =>
          p.festival_ids?.includes(f.id),
        ).sort(availableFirst);
        if (!collection.length) return null;
        const all = expanded === f.id;
        return (
          <section className="festival" key={f.id} aria-label={f.name}>
            <div className="row">
              <b>{saving(f)}</b>
              <button
                aria-expanded={all}
                onClick={() => expand(all ? undefined : f.id)}
              >
                {all
                  ? "نمایش کمتر"
                  : "نمایش همه (" + number(collection.length) + ")"}
              </button>
            </div>
            <h2>{f.name}</h2>
            {f.description && <p>{f.description}</p>}
            <small>تا {date(f.ends_at)}</small>
            <div
              className={all ? "grid" : "festival-track"}
              id={"festival-" + f.id}
            >
              {collection.map(p => card(p))}
            </div>
            {!all && collection.length > 1 && (
              <div className="row">
                {["قبلی", "بعدی"].map((title, i) => (
                  <button
                    key={title}
                    className="light"
                    onClick={() => {
                      const track = document.getElementById(
                        "festival-" + f.id,
                      )!;
                      track.scrollBy({
                        left:
                          (i ? -1 : 1) *
                          ((track.firstElementChild?.clientWidth ?? 160) + 12),
                        behavior: "smooth",
                      });
                    }}
                  >
                    {title}
                  </button>
                ))}
              </div>
            )}
          </section>
        );
      })}
      <div id="collection" className="chips" style={{scrollMarginTop:70}}>
        {[["all","همه محصولات"],["sale","تخفیف‌خورده‌ها"],["recent","بازدیدهای اخیر"]].map(([key,title])=><button key={key} aria-pressed={!savedOnly&&section===key} className={!savedOnly&&section===key?"":"light"} onClick={()=>{showSaved(false);browse(key);search("");filter(0)}}>{title}</button>)}
      </div>
      <div className="row catalogTitle">
        <h2>{savedOnly ? "علاقه‌مندی‌ها" : "محصولات"} <small>{number(savedOnly ? favorites.items.length : items.length)} کالا</small></h2>
        <button className="savedTab" aria-pressed={savedOnly} onClick={() => showSaved(!savedOnly)}>
          {savedOnly ? "همه محصولات" : (
            <><Bookmark size={18} /> علاقه‌مندی‌ها <b>{number(favorites.items.length)}</b></>
          )}
        </button>
      </div>
      {pricing.tools}
      {saveError}
      {savedOnly ? (
        <>
          {!buyer && (
            <details className="saveLogin">
              <summary>ذخیره در این مرورگر · ورود و همگام‌سازی</summary>
              <ChatLogin favorites login={login} />
            </details>
          )}
          <FavoritesList favorites={favorites} pricing={pricing}/>
        </>
      ) : (
        <>
      <div className="shopSearch">
          <Search size={20} aria-hidden />
          <input
            type="search"
            placeholder="جستجو در محصولات"
            aria-label="جستجوی محصول"
            value={query}
            maxLength={120}
            onChange={(e) => search(e.target.value)}
          />
      </div>
      {data.categories.length > 0 && (
        <div className="chips">
          {[{ id: 0, name: "همه" }, ...data.categories].map((c) => (
            <button
              key={c.id}
              className={cat === c.id ? "" : "light"}
              aria-pressed={cat === c.id}
              onClick={() => filter(c.id)}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}
      {(matches.missed || unavailable) && (
        <section className="requestMatch">
          <strong role="status">{unavailable ? items.some(r=>(r.variant??r.product).reserved)?"موجودی این انتخاب فعلاً رزرو شده است.":"این انتخاب فعلاً ناموجود است." : "نتیجه دقیقی برای «" + query.trim() + "» پیدا نشد."}</strong>
          <p>درخواستت را برای فروشنده بفرست تا وقتی موجود شد در «گفت‌وگوهای من» خبرت کند.</p>
          <button onClick={() => requestStock(query.trim())}>
            <MessageSquarePlus size={19} />موجود شد خبرم کن
          </button>
        </section>
      )}
      {suggestions.length > 0 && <h2 className="suggestionTitle">
        {matches.similar ? "محصولات مشابه" : "سایر محصولات فروشگاه"}
      </h2>}
      {(items.length > 0 || suggestions.length > 0) && (
        <div className="grid catalogGrid">
          {(matches.missed ? suggestions : items).map(r => card(r.product,query.trim()||section==="sale"||pricing.active?r.variant:undefined))}
        </div>
      )}
      {!items.length && !matches.missed && (
        <p className="shopEmpty">
          {query || cat || pricing.active ? "محصولی با این مشخصات پیدا نشد." : section==="recent"?"هنوز محصولی را ندیده‌اید.":section==="sale"?"فعلاً محصول تخفیف‌خورده‌ای نیست.":"هنوز محصولی در ویترین نیست."}
          {(query || !!cat) && <button className="light" onClick={() => filter(0)}>جستجو در همه دسته‌ها</button>}
        </p>
      )}
        </>
      )}
      {detail && (
        <dialog
          className="shopDetail"
          aria-label={detail.name}
          ref={(el) => {
            el?.showModal();
          }}
          onClose={() => show(undefined)}
        >
          <header>
            <h2>{detail.name}</h2>
            {bookmark(detail)}
            <button className="light" aria-label="بستن" onClick={() => show(undefined)}>
              <X size={21} />
            </button>
          </header>
          {saveError}
          {detail.images[photo] && (
            <img
              className="featured"
              src={imageUrl(detail.images[photo].image_path)}
              alt={detail.name}
            />
          )}
          {detail.images.length > 1 && <div className="chips">
            {detail.images.map((img, i) => (
              <button
                className="thumb"
                key={img.image_path}
                aria-pressed={i === photo}
                onClick={() => select(i)}
              >
                <img src={imageUrl(img.image_path)} alt={"تصویر " + (i + 1)} />
              </button>
            ))}
          </div>}
          {social.actions(detail, true)}
          <Stars key={detail.id} item={detail} changed={(rating,rating_count)=>setData(prev=>prev&&({...prev,products:prev.products.map(p=>p.id===detail.id?{...p,rating,rating_count}:p)}))}/>
          <p>{detail.description}</p>
          {variant && detail.variants.some(colorName) ? (
            <VariantColors
              variants={detail.variants}
              current={variant}
              choose={(v) => {
                if(!v.stock){const text=[detail.name,...Object.values(v.options)].join(" ");visit(slug,detail.id,"unavailable",text.slice(0,120));requestStock(text);return}
                pick(v);
                select(v.photo ? v.photo - 1 : 0);
              }}
            />
          ) : detail.variants.length ? (
            detail.variants.map((v) => (
              <button
                className="option light" data-sold-out={!v.stock&&!v.reserved} data-held={!v.stock&&!!v.reserved}
                key={v.id}
                aria-pressed={variant?.id === v.id}
                onClick={() => {
                  if(!v.stock){const text=[detail.name,...Object.values(v.options)].join(" ");visit(slug,detail.id,"unavailable",text.slice(0,120));requestStock(text);return} pick(v);
                  select(v.photo ? v.photo - 1 : 0);
                }}
              >
                {v.photo && detail.images[v.photo - 1] && (
                  <img
                    alt=""
                    src={imageUrl(detail.images[v.photo - 1].image_path)}
                  />
                )}
                {Object.entries(v.options)
                  .map(([k, val]) => k + " " + val)
                  .join(" / ")}{" "}
                ·{" "}
                {v.original_price != null && (
                  <del>{number(v.original_price)}</del>
                )}{" "}
                {v.stock ? number(v.price) + " تومان" : v.reserved?"رزرو شده":"ناموجود"}
                {v.stock > 0 && v.special_until && (
                  <SaleCountdown until={v.special_until} />
                )}
              </button>
            ))
          ) : (
            <strong>
              {detail.discount_price != null && (
                <del>{number(detail.discount_price)} </del>
              )}{" "}
              {detail.stock ? number(detail.price) + " تومان" : <span className={detail.reserved?"heldUnits":"stockWarning"}>{detail.reserved?"رزرو شده":"ناموجود"}</span>}
              {detail.special_until && (
                <SaleCountdown until={detail.special_until} />
              )}
            </strong>
          )}
          {detail.variants.filter(v=>!v.stock&&v.reserved).map(v=><p key={v.id} className="heldUnits">{Object.values(v.options).join(" · ")} · رزرو شده، در انتظار تکمیل خرید</p>)}
          {detail.variants.some(v=>!v.stock) && <details className="shopPolicies">
            <summary>درخواست سایز یا رنگ غیرقابل خرید</summary>
            {detail.variants.filter(v=>!v.stock).map(v=><button type="button" className="light" key={v.id} onClick={()=>{
              const text=[detail.name,...Object.values(v.options)].join(" ");
              visit(slug,detail.id,"unavailable",text.slice(0,120));
              requestStock(text);
            }}>{Object.values(v.options).join(" · ")} · خبرم کن</button>)}
          </details>}
          {products.some(p=>p.id!==detail.id && inStock(p)) && <section className="relatedGoods">
            <h3>شاید این‌ها را هم بپسندید</h3>
            <div>{products.filter(p=>p.id!==detail.id && inStock(p)).map(p=>{
              const words = normalizeSearch(detail.name).split(" ");
              const score = (detail.category_id && detail.category_id===p.category_id ? 5 : 0)
                + normalizeSearch(p.name).split(" ").filter(word=>words.includes(word)).length*2
                - Math.abs(p.price-detail.price)/Math.max(1,p.price,detail.price);
              return {p,score};
            }).sort((a,b)=>b.score-a.score).slice(0,5).map(({p})=>
              <button type="button" key={p.id} onClick={e=>{
                e.currentTarget.closest("dialog")?.scrollTo(0,0);
                const first=p.variants.find(v=>v.stock);
                pick(first);select((first?.photo??1)-1);show(p);visit(slug,p.id);
              }}><Photo item={p} index={0}/><strong>{p.name}</strong><span>{number(p.price)} تومان</span></button>)}</div>
          </section>}
          <footer>
          <button
            aria-label="گفت‌وگو با فروشنده"
            className="addCart light chatEntry"
            onClick={() => openChat({ id: detail.id, name: detail.name })}
          >
            <MessageCircle size={20} />
            <span>گفت‌وگو با فروشنده</span>
          </button>
          {(variant?.stock ?? detail.stock) ? (
            <button
              className="addCart"
              disabled={!!detail.variants.length && !variant}
              onClick={() => {
                if (cart.add(detail, variant)) { visit(slug, detail.id, "cart"); show(undefined); } else if (variant || !detail.variants.length) {show(undefined);cart.show(true)}
              }}
            >
              <ShoppingBag size={20} /> افزودن به سبد خرید
            </button>
          ) : (
            <button className="addCart" onClick={() => requestStock(
              [detail.name, ...Object.values(variant?.options ?? {})].join(" ")
            )}>
              <MessageSquarePlus size={19} /> موجود شد خبرم کن
            </button>
          )}
          </footer>
        </dialog>
      )}
      {social.dialog}
    </LoadingLogo.Provider>
  );
}

export default function App() {
  if (location.pathname === "/nearby") return <Suspense fallback={<Loader size="full" label="دریافت نقشه" />}><Nearby /></Suspense>;
  if (location.pathname === "/explore") return <Explore />;
  const token = location.pathname.match(/^\/pay\/([a-zA-Z0-9]{48})$/)?.[1];
  if (token) return <Pay token={token} />;
  const slug = location.pathname.match(/^\/shop\/([\w-]+)/)?.[1];
  if (!slug && sessionStorage.getItem("seller")) return <Seller />;
  return (
    <main className={slug ? "storefront" : undefined}>
      {!slug&&<div className="brand">
        <img src="/brand/dokban.svg" width="44" height="44" alt="" /> دکان‌بان
      </div>}
      {slug ? <Shop slug={slug} /> : <Seller />}
    </main>
  );
}
