import {useState} from "react";
import {Star,UserRound,BookmarkMinus,Store} from "lucide-react";
import {Sheet} from "./Sheet";
import {ChatLogin} from "./ProductChat";
import {api,number,imageUrl} from "./api";
import type {useFavorites} from "./useFavorites";
import "./customer.css";

export function AccountButton({buyer,login}:{buyer:string;login:(t:string)=>void}){
 const [open,show]=useState(false);
 return <>
  <button type="button" className="light customerEntry" onClick={()=>show(true)}><UserRound size={17}/>{buyer?"حساب من":"ورود مشتری"}</button>
  {open&&<Sheet title={buyer?"حساب مشتری":"ورود مشتری"} close={()=>show(false)}>
   {buyer?<><p>با شماره تأییدشده وارد شده‌اید.</p><CustomerLogout login={login}/></>:<ChatLogin purpose="account" login={token=>{login(token);show(false)}}/>}
  </Sheet>}
 </>
}
type RatingItem={id:number;rating?:number|null;rating_count?:number};
export function Score({item}:{item:RatingItem}){
 return <small className="productScore"><Star size={15} fill="#ffb528" color="#985800"/>{item.rating_count?Number(item.rating).toLocaleString("fa-IR")+" از ۵ · "+number(item.rating_count)+" رأی":"بدون امتیاز"}</small>
}
export function Stars({item,changed}:{item:RatingItem;changed:(rating:number,count:number)=>void}){
 const [mine,select]=useState(0),[busy,wait]=useState(false),[error,warn]=useState("");
 return <section className="rateProduct">
  <strong>امتیاز شما</strong><Score item={item}/>
  <div role="group" aria-label="امتیاز محصول" dir="ltr">
   {[1,2,3,4,5].map(star=><button type="button" key={star} disabled={busy} aria-pressed={star===mine} aria-label={number(star)+" ستاره"} onClick={async()=>{
    wait(true);warn("");
    try{
     const result=await api<{rating:number;rating_count:number}>("explore/"+item.id+"/rating","PUT",{stars:star},"buyer");
     select(star);changed(result.rating,result.rating_count);
    }catch(e){warn((e as Error).message)}finally{wait(false)}
   }}><Star size={26} fill={star<=mine?"#ffb528":"none"} color={star<=mine?"#985800":"var(--muted)"}/></button>)}
  </div>
  {mine>0&&<small role="status">{number(mine)} ستاره ثبت شد. برای تغییر، دوباره انتخاب کنید.</small>}
  {error&&<small role="alert">{error}</small>}
 </section>
}
export function FavoritesList({favorites,pricing}:{favorites:ReturnType<typeof useFavorites>;pricing:ReturnType<typeof import("./PriceTools").usePriceTools>}){
 const [query,search]=useState("");
 const rows=favorites.items.filter(p=>pricing.allows(p.price)&&(p.name+" "+p.store).toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>Number(b.available)-Number(a.available)||pricing.compare(a,b));
 return <div className="allFavorites">
 <input type="search" aria-label="جستجوی علاقه‌مندی‌ها" placeholder="نام محصول یا فروشگاه" value={query} onChange={e=>search(e.target.value)}/>
 {!rows.length&&!favorites.busy&&<p>{favorites.items.length?"نتیجه‌ای پیدا نشد.":"هنوز محصولی ذخیره نکرده‌اید."}</p>}
 {rows.map(p=><div key={p.id} className="savedProduct">
  <a href={"/shop/"+encodeURIComponent(p.slug)+"?product="+p.id}>
    {p.image?<img src={imageUrl(p.image)} alt=""/>:<Store size={40}/>}
    <div><strong>{p.name}</strong><small><Store size={14}/>{p.store}</small>
    <b>{p.available?number(p.price)+" تومان":"ناموجود"}</b></div>
  </a>
  <button className="light" disabled={favorites.busy} aria-label={"حذف "+p.name+" از علاقه‌مندی‌ها"} onClick={()=>favorites.toggle(p.id,p.slug)}><BookmarkMinus size={18}/></button>
 </div>)}
 </div>
}

export function CustomerLogout({login}:{login:(token:string)=>void}){
 return <button type="button" className="light" onClick={async()=>{
     try{await api("auth/logout","POST",undefined,"buyer")}finally{sessionStorage.removeItem("buyer");login("");location.reload()}
   }}>خروج از حساب</button>;
}
