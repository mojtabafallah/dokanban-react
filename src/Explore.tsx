import {AccountButton,Score,Stars,FavoritesList} from "./Customer";
import {useFavorites} from "./useFavorites";
import {onLive} from "./live";
import {usePriceTools} from "./PriceTools";
import { MobileDock } from "./MobileDock";
import { Loader } from "./Loader";
import { useEffect, useState } from "react";
import { Sheet } from "./Sheet";
import { useFollowing } from "./useFollowing";
import { ArrowRight, Check, ChevronLeft, Compass, Heart, MessageCircle, Search, Store, X } from "lucide-react";
import { api, date, imageUrl, number } from "./api";
import { ChatLogin } from "./ProductChat";
import "./explore.css";
import { StoryStrip } from "./Stories";

type Item = {
  id: number;
  name: string;
  store: string;
  slug: string;
  image: string | null;
  price: number | null;
  multiple: boolean;
  rating?:number;rating_count?:number;
  likes: number;
  variant?:number|null;
  liked: boolean;
  comments: number;
};
type Entry = { id: number; body: string; created_at: string; name?: string };
type Page<T> = { items: T[]; more: boolean };

function ReviewList({ path, seller = false, status = "" }: { path: string; seller?: boolean; status?: string }) {
  const [page, change] = useState(1);
  const [result, set] = useState<Page<Entry>>();
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  const [revision, retry] = useState(0);
  useEffect(()=>seller?onLive("comment moderation",()=>retry(n=>n+1)):undefined,[seller]);
  useEffect(() => {
    let active = true;
    const url = path + (seller ? "?status=" + status + "&" : "?") + "page=" + page;
    api<Page<Entry>>(url, "GET", undefined, seller ? "seller" : "buyer")
      .then(data => {
        if (!active) return;
        if (!data.items.length && page > 1) change(page - 1);
        else set(data);
      })
      .catch(e => { if (active) warn(e.message); });
    return () => { active = false; };
  }, [path, seller, status, page, revision]);
  async function moderate(id: number, decision: string) {
    wait(true);
    warn("");
    try {
      await api("product-comments/" + id, "PATCH", { status: decision });
      set(undefined);
      retry(n => n + 1);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function move(next: number) {
    set(undefined);
    change(next);
  }
  return (
    <div className="reviewList" aria-live="polite">
      {error && <p role="alert">{error} <button onClick={() => { warn(""); retry(n => n + 1); }}>تلاش مجدد</button></p>}
      {!result && !error && <Loader label="دریافت نظرات" />}
      {result?.items.length === 0 && <p>{seller ? "نظری در این بخش نیست." : "هنوز نظری منتشر نشده است."}</p>}
      {result?.items.map(c => (
        <section key={c.id}>
          <strong>{c.name ?? "مشتری"}</strong>
          <small>{date(c.created_at)}</small>
          <p dir="auto">{c.body}</p>
          {seller && <div>
            {status !== "approved" && <button disabled={busy} onClick={() => moderate(c.id, "approved")}><Check size={17} />تأیید و انتشار</button>}
            {status !== "rejected" && <button disabled={busy} className="danger" onClick={() => moderate(c.id, "rejected")}><X size={17} />{status === "approved" ? "لغو انتشار" : "رد نظر"}</button>}
          </div>}
        </section>
      ))}
      {result && <div className="reviewPages">
        {page > 1 && <button className="light" disabled={busy} onClick={() => move(page - 1)}>قبلی</button>}
        {result.more && <button className="light" disabled={busy} onClick={() => move(page + 1)}>بعدی</button>}
      </div>}
    </div>
  );
}

export function CommentInbox() {
  const [status, select] = useState("pending");
  return (
    <div className="editor moderation">
      <p>فقط نظرهای تأییدشده در اکسپلور نمایش داده می‌شوند.</p>
      <div className="chips">
        {[["pending", "در انتظار تأیید"], ["approved", "منتشرشده"], ["rejected", "ردشده"]].map(([value, name]) =>
          <button key={value} aria-pressed={status === value} className={status === value ? "" : "light"} onClick={() => select(value)}>{name}</button>
        )}
      </div>
      <ReviewList key={status} seller path="product-comments" status={status} />
    </div>
  );
}

export function Discussion({ product, close }: {
  product: Pick<Item, "id" | "name">; close: () => void;
}) {
  const path = "explore/" + product.id + "/comments";
  const [text, write] = useState("");
  const [sent, confirm] = useState(false);
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  return (
    <Sheet title={"نظرات " + product.name} close={close}>
      <ReviewList path={path} />
      {(
        <form onSubmit={async e => {
          e.preventDefault();
          if (!text.trim() || busy) return;
          wait(true);
          warn("");
          try {
            await api(path, "POST", { body: text.trim() }, "buyer");
            write("");
            confirm(true);
          } catch (err) {
            warn((err as Error).message);
          } finally {
            wait(false);
          }
        }}>
          <label>نظر شما
            <textarea required rows={3} maxLength={600} disabled={busy} value={text} onChange={e => { write(e.target.value); confirm(false); }} />
          </label>
          <small role="status">{sent ? "نظر ثبت شد و در انتظار تأیید فروشنده است." : "نظر شما پس از تأیید فروشنده منتشر می‌شود."}</small>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy || !text.trim()}>ارسال نظر</button>
        </form>
       )}
    </Sheet>
  );
}

function Feed({ params, query, following, follow }: {
  params:string; query: string; following: boolean; follow: ReturnType<typeof useFollowing>["button"];

}) {
  const [items, set] = useState<Item[]>([]);
  const [more, next] = useState(false);
  const [loading, wait] = useState(true);
  const [error, warn] = useState("");
  const [discussion, open] = useState<Item>();
  const [ratingId,rate]=useState<number>();
  const selected=items.find(item=>item.id===ratingId);

  const [liking, lock] = useState<number>();
  const [likeError, fail] = useState<number>();
  const [before, cursor] = useState(0);
  const [revision, retry] = useState(0);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      const url = (following ? "following/products" : "explore") + "?q=" + encodeURIComponent(query) + (params ? "&"+params+"&offset="+before : before ? "&before=" + before : "");
      api<Page<Item>>(url, "GET", undefined, "buyer").then(data => {
        if (!active) return;
        set(prev => before ? [...prev, ...data.items] : data.items);
        next(data.more);
      }).catch(e => { if (active) warn(e.message); })
        .finally(() => { if (active) wait(false); });
    }, query && !before ? 300 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [query, before, revision, following,params]);
  async function like(item: Item) {
    lock(item.id);
    fail(undefined);
    try {
      const result = await api<{ likes: number }>("explore/" + item.id + "/like", "PUT", { liked: !item.liked }, "buyer");
      set(rows => rows.map(p => p.id === item.id ? { ...p, liked: !item.liked, likes: result.likes } : p));
    } catch {
      fail(item.id);
    } finally {
      lock(undefined);
    }
  }
  return (
    <>
      <div className="exploreGrid">
        {items.map(item => {
          const url = "/shop/" + encodeURIComponent(item.slug);
          return (
            <article key={item.id}>
              <a className="discoverProduct" href={url + "?product=" + item.id+(item.variant?"&variant="+item.variant:"")}>
                {item.image ? <img loading="lazy" src={imageUrl(item.image)} alt="" /> : <span className="blank"><Store size={40} /></span>}
                <strong>{item.name}</strong>
                <span>{item.price === null ? "ناموجود" : (item.multiple ? "از " : "") + number(item.price) + " تومان"}</span>
              </a>
              <button className="rateEntry" aria-label={"امتیاز به "+item.name} onClick={()=>rate(item.id)}>{item.rating_count?<Score item={item}/>:"☆ امتیاز بدهید"}</button>
              <a className="discoverStore" href={url}><Store size={15} />{item.store}<ChevronLeft size={15} /></a>
              {!following && follow(item.slug, item.store)}
              <footer>
                <button aria-pressed={item.liked} aria-label={"لایک " + item.name} disabled={liking !== undefined} onClick={() => like(item)}>
                  <Heart size={20} fill={item.liked ? "currentColor" : "none"} />{number(item.likes)}
                </button>
                <button aria-label={"نظرات " + item.name} onClick={() => open(item)}><MessageCircle size={20} />{number(item.comments)}</button>
              </footer>
              {likeError === item.id && <p role="alert">لایک ذخیره نشد. دوباره تلاش کنید.</p>}
            </article>
          );
        })}
      </div>
      {loading ? <Loader label="دریافت محصولات" /> : error ? (
        <p role="alert">{error} <button onClick={() => { warn(""); wait(true); retry(n => n + 1); }}>تلاش مجدد</button></p>
      ) : more ? (
        <button className="moreProducts" onClick={() => { wait(true); cursor(params?items.length:items[items.length - 1].id); }}>محصولات بیشتر</button>
      ) : !items.length && <p role="status">محصولی پیدا نشد.</p>}
      {selected&&<Sheet title={selected.name} close={()=>rate(undefined)}><Stars item={selected} changed={(rating,rating_count)=>set(rows=>rows.map(p=>p.id===selected.id?{...p,rating,rating_count}:p))}/></Sheet>}
      {discussion && <Discussion product={discussion} close={() => open(undefined)} />}
    </>
  );
}

export function Explore() {
  useEffect(() => { document.title = "اکسپلور | دکان‌بان"; }, []);
  const pricing=usePriceTools();
  const [deals,setDeals]=useState(false);
  const params=pricing.active||deals?new URLSearchParams({min:pricing.min,max:pricing.max,sort:pricing.sort,discounted:deals?"1":"0"}).toString():"";
  const [buyer, login] = useState(sessionStorage.getItem("buyer") ?? "");
  const [following, select] = useState(location.hash === "#following");
  const favorites=useFavorites(buyer);
  const [saved,openSaved]=useState(false);
  const savedTools=usePriceTools();
  const follows = useFollowing(buyer, login);
  const shops = follows.stores ?? [];
  const group = shops.map(s => s.slug).join(",");
  const latest = shops.map(s => s.latest_product).join(",");
  const updates = shops.map(s => s.latest_story).join(",");
  useEffect(() => {
    const sync = () => select(location.hash === "#following");
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const [query, search] = useState("");
  const from = new URLSearchParams(location.search).get("from");
  return (
    <main className="explorePage">
    <MobileDock page="explore" from={from} query={query} following={following} onSearch={term => {
      if (following && (!buyer || !shops.length)) location.hash = "all";
      search(term);
    }} />
      <header>
        {from && /^[a-zA-Z0-9_-]+$/.test(from) && <a aria-label="بازگشت به فروشگاه" href={"/shop/" + from}><ArrowRight /></a>}
        <h1>اکسپلور</h1>
        <a href="/nearby" style={{marginInlineStart:"auto",fontSize:13,width:"auto",padding:"0 10px",borderRadius:18}}>اطراف من</a>
        <img src="/brand/dokban.svg" alt="دکان‌بان" width="44" height="44" style={{marginInlineStart:0}} />
      </header>
      <div className="customerShortcuts"><AccountButton buyer={buyer} login={login}/><button className="light" onClick={()=>openSaved(true)}>علاقه‌مندی‌ها ({number(favorites.items.length)})</button></div>
      {saved&&<Sheet title="علاقه‌مندی‌های من" close={()=>openSaved(false)}>{savedTools.tools}{favorites.error&&<p role="alert">{favorites.error}</p>}<FavoritesList favorites={favorites} pricing={savedTools}/></Sheet>}
      <nav className="feedTabs">
        <a href="#all" aria-current={!following ? "page" : undefined} onClick={() => search("")}>همه</a>
        <a href="#following" aria-current={following ? "page" : undefined} onClick={() => search("")}>دنبال‌شده‌ها {shops.length > 0 && number(shops.length)}</a>
      </nav>
      {follows.feedback}
      {following && !buyer ? <ChatLogin follow login={login} /> :
       following && !follows.stores ? <Loader label="دریافت فروشگاه‌ها" /> :
       following && !shops.length ? <div className="shopEmpty">
          هنوز فروشگاهی را دنبال نکرده‌اید.
          <a className="button" href="#all">کشف فروشگاه‌ها</a>
       </div> : <>
        <div className="shopSearch"><Search size={20} /><input type="search" aria-label="جستجو در اکسپلور" maxLength={80} placeholder="جستجوی محصول یا فروشگاه" value={query} onChange={e => search(e.target.value)} /></div>
        {following && <details className="followList">
          <summary>مدیریت فروشگاه‌های دنبال‌شده</summary>
          {shops.map(s => <div key={s.slug}><a href={"/shop/" + encodeURIComponent(s.slug)}>{s.name}</a>{follows.button(s.slug,s.name)}</div>)}
        </details>}
        <StoryStrip following={following} key={following ? group + ":" + updates : "all"} />
        <h2><Compass size={19} />{query.trim() ? "نتایج جستجو" : following ? "تازه‌های فروشگاه‌های من" : "تازه‌ترین محصولات"}</h2>
        <div className="chips"><button className={deals?"light":""} aria-pressed={!deals} onClick={()=>setDeals(false)}>همه محصولات</button><button className={deals?"":"light"} aria-pressed={deals} onClick={()=>setDeals(true)}>تخفیف‌خورده‌ها</button></div>
        {pricing.tools}
        <Feed params={params} key={params+":"+(following ? group + ":" + latest : "all") + ":" + query.trim()} query={query.trim()}
          following={following} follow={follows.button} />
       </>}
    </main>
  );
}
