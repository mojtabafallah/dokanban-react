import { useEffect, useRef } from "react";
import { Compass, MapPin, Search, ShoppingBag, Store, Menu, Users, X } from "lucide-react";
import "./dock.css";

type Props = {
  page: "nearby" | "explore" | "shop";
  from: string | null;
  query: string;
  following?: boolean;
  onSearch: (term: string) => void;
  shop?: { count: number; cart: () => void; unread: number;
    actions: [string, () => void][] };
};

export function MobileDock({ page, from, shop, query, onSearch, following }: Props) {
  const sheet = useRef<HTMLDialogElement>(null);
  const slug = from && /^[\w-]+$/.test(from) ? from : "";
  const suffix = slug ? "?from=" + slug : "";
  const finder = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const hint = page === "nearby" ? "نام مغازه، محله یا محصول" :
    page === "shop" ? "جستجو در همه محصولات فروشگاه" : "جستجوی محصول یا فروشگاه";
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    function fit() {
      if (finder.current?.open && viewport) {
        finder.current.style.bottom = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) + "px";
      }
    }
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
    };
  }, []);
  function openSearch() {
    if (!finder.current || !field.current) return;
    field.current.value = query;
    finder.current.style.bottom = "0px";
    finder.current.showModal();
    field.current.focus();
    field.current.select();
  }
  function submit(term: string) {
    finder.current?.close();
    onSearch(term.trim());
    requestAnimationFrame(() => {
      document.querySelector(page === "nearby" ? "#nearbyResults" : ".shopSearch")?.scrollIntoView({block:"start"});
    });
  }
  return <>
    <nav className="mobileDock" aria-label="دسترسی سریع">
      <a href={"/nearby"+suffix} onClick={e=>{
        if(page==="nearby"){e.preventDefault();window.scrollTo(0,0)}
      }} aria-current={page==="nearby" ? "page":undefined}><MapPin/>اطراف من</a>
      <a href={"/explore"+suffix} aria-current={page==="explore" && !following ? "page":undefined}><Compass/>اکسپلور</a>
      <button className="dockSearch" aria-haspopup="dialog" onClick={openSearch}><Search/>جستجو</button>
      {shop ? <button className="dockCart" onClick={shop.cart}><ShoppingBag/>سبد خرید
        {shop.count>0 && <b>{shop.count.toLocaleString("fa-IR")}</b>}</button>
        : slug && <a href={"/shop/"+slug}><Store/>ویترین</a>}

      {shop ? <button aria-haspopup="dialog" onClick={()=>sheet.current?.showModal()}><Menu/>بیشتر
        {shop.unread>0 && <b>{shop.unread.toLocaleString("fa-IR")}</b>}</button>
        : <a aria-current={following ? "page":undefined} href={"/explore"+suffix+"#following"}><Users/>دنبال‌شده‌ها</a>}
    </nav>
    <dialog ref={finder} className="dockSheet dockFinder" aria-label={hint}
      onClick={e=>{if(e.target===finder.current) finder.current.close()}}>
      <form onSubmit={e=>{e.preventDefault();submit(field.current?.value ?? "")}}>
        <div>
          <button type="button" aria-label="بستن" onClick={()=>finder.current?.close()}><X/></button>
          <strong>{page==="nearby" ? "جستجوی مغازه" : "جستجوی محصول"}</strong>
          {query && <button type="button" onClick={()=>submit("")}>حذف جستجو</button>}
        </div>
        <input ref={field} type="search" enterKeyHint="search" maxLength={page==="shop"?120:80} aria-label={hint} placeholder={hint}/>
        <button type="submit"><Search size={20}/>نمایش نتایج</button>
      </form>
    </dialog>
    {shop && <dialog className="dockSheet dockDrawer" ref={sheet} aria-label="امکانات فروشگاه"
      onClick={e=>{if(e.target===sheet.current) sheet.current.close()}}>
      <section>
        <div><strong>امکانات فروشگاه</strong><button aria-label="بستن" onClick={()=>sheet.current?.close()}><X/></button></div>
        {shop.actions.map(([label,action])=><button key={label} onClick={()=>{sheet.current?.close();action()}}>{label}</button>)}
        <a href={"/explore"+suffix+"#following"}>دنبال‌شده‌ها</a>
      </section>
    </dialog>}
  </>;
}
