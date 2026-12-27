import {usePriceTools} from "./PriceTools";
import {useEffect,useState} from "react";
import {Pencil,Copy,Trash2,RotateCcw} from "lucide-react";
import {api,number,digits,type Product,type Category} from "./api";
import {Photo} from "./Photo";
import {ProductQR} from "./Activity";
import "./shelf.css";

const labels={all:"همه",published:"منتشرشده",draft:"پیش‌نویس",trash:"سطل زباله"};
export type ShelfTab=keyof typeof labels;
const normalize=(s:string)=>digits(s).replace(/ي/g,"ی").replace(/ك/g,"ک").toLowerCase().trim();

export function ProductShelf({items,categories,slug,edit,refresh,tab,setTab}:{
 items:Product[];categories:Category[];slug:string;edit:(p:Product)=>void;refresh:()=>Promise<void>;tab:ShelfTab;setTab:(t:ShelfTab)=>void
}){
 const pricing=usePriceTools();
 const [trash,setTrash]=useState<Product[]>();
 const [query,search]=useState("");
 const [busy,lock]=useState(false);
 const [notice,tell]=useState("");
 const [failure,fail]=useState("");
 useEffect(()=>{
   let active=true;
   api<Product[]>("products?trash=1").then(list=>{if(active)setTrash(list)}).catch(e=>{if(active)fail(e.message)});
   return ()=>{active=false};
 },[items]);
 const groups={all:items,published:items.filter(p=>p.is_available),draft:items.filter(p=>!p.is_available),trash};
 const category=(p:Product)=>categories.find(c=>c.id===p.category_id)?.name;
 const words=normalize(query).split(/\s+/);
 const list=groups[tab]?.filter(p=>{
    const text=normalize([p.name,p.barcode,category(p),...p.variants.map(v=>v.sku)].join(" "));
    return pricing.allows(p.price)&&words.every(w=>text.includes(w));
 }).sort(pricing.compare);
 async function move(p:Product,action:"publish"|"draft"|"trash"|"restore"){
   const deleting=action==="trash";
   if(deleting&&!confirm("«"+p.name+"» به سطل زباله منتقل شود؟ بعداً می‌توانید آن را بازیابی کنید."))return;
   lock(true);fail("");tell("");
   try{
     await api("products/"+p.id+(deleting?"":"/status"),deleting?"DELETE":"PATCH",{action,revision:p.revision});
     await refresh();
     if(action==="restore")setTrash(old=>old?.filter(x=>x.id!==p.id));
     tell("«"+p.name+"» "+{publish:"منتشر شد.",draft:"به پیش‌نویس منتقل شد.",trash:"به سطل زباله رفت.",restore:"در پیش‌نویس‌ها بازیابی شد."}[action]);
   }catch(e){fail((e as Error).message)}finally{lock(false)}
 }
 return <div className="shelf">
   <div className="shelfTabs">{(Object.keys(labels) as ShelfTab[]).map(t=>
     <button key={t} aria-pressed={tab===t} onClick={()=>{setTab(t);tell("");search("")}}>{labels[t]}<b>{groups[t]?number(groups[t].length):"…"}</b></button>)}</div>
   <input type="search" aria-label="جستجوی محصول" placeholder="نام محصول، دسته یا بارکد" value={query} onChange={e=>search(e.target.value)}/>
   {pricing.tools}
   {failure&&<p role="alert">{failure}</p>}
   {notice&&<p role="status">{notice}</p>}
   {list?.length===0&&<p>{query?"محصولی با این مشخصات پیدا نشد.":{all:"اولین محصول را اضافه کنید.",draft:"پیش‌نویسی ندارید.",published:"هنوز محصولی منتشر نشده است.",trash:"سطل زباله خالی است."}[tab]}</p>}
   <div className="shelfGrid">{list?.map(p=>{
     const held=p.reserved??0,available=Math.max(0,p.stock-held);
     const deleted=tab==="trash";
     return <div className="shelfCard" key={p.id}>
       <div className="shelfTop"><Photo item={p}/><div>
         <strong>{p.name}</strong>
         <div className="shelfMeta"><span data-live={!deleted&&p.is_available}>{deleted?"حذف‌شده":p.is_available?"منتشرشده":"پیش‌نویس"}</span>{category(p)} {p.variants.length?number(p.variants.length)+" تنوع":""}</div>
         <b>{number(p.price)} <small>تومان</small></b>
         <div style={{fontSize:12,color:"var(--muted)"}}>{number(p.views??0)} بازدید · {p.rating_count?"★ "+Number(p.rating).toLocaleString("fa-IR")+" ("+number(p.rating_count)+" رأی)":"بدون امتیاز"}</div>
       </div></div>
       {deleted?<button disabled={busy} onClick={()=>move(p,"restore")}><RotateCcw size={16}/> بازیابی در پیش‌نویس‌ها</button>:<>
       <div className="shelfStock">
         <div>انبار<b>{number(p.stock)}</b></div>
         <div style={{color:held?"#984300":undefined}}>رزرو شده<b>{number(held)}</b></div>
         <div style={{color:available?"#00654c":"#af2032"}}>قابل فروش<b>{number(available)}</b></div>
       </div>
       {!!held&&<details><summary>{available?"جزئیات رزرو":"تمام موجودی رزرو شده است"}</summary>
       {p.variants.filter(v=>v.reserved).map(v=><div key={v.id}>{Object.values(v.options).join(" · ")} · {number(v.reserved!)} عدد رزرو شده</div>)}
       <a href="#orders">مشاهده سفارش‌ها</a></details>}
       <div className="shelfActions">
         <button onClick={()=>edit(p)} disabled={busy}><Pencil size={15}/>ویرایش</button>
         <button className="light" disabled={busy} onClick={()=>move(p,p.is_available?"draft":"publish")}>{p.is_available?"پیش‌نویس کردن":"انتشار"}</button>
         {p.is_available&&<ProductQR slug={slug} product={p}/>}
         <button className="light" title="کپی محصول" aria-label="کپی محصول" disabled={busy} onClick={()=>edit({...p,id:0,sale_price:null,sale_ends_at:null,sale_starts_at:null,barcode:null,name:p.name+" (کپی)",stock:0,reserved:0,images:[],is_available:false,variants:p.variants.map(v=>({...v,id:0,stock:0,reserved:0,sku:null,photo:null,sale_price:null,sale_ends_at:null,sale_starts_at:null}))})}><Copy size={16}/></button>
         <button className="shelfDelete" disabled={busy} title="انتقال به سطل زباله" aria-label="انتقال به سطل زباله" onClick={()=>move(p,"trash")}><Trash2 size={16}/></button>
       </div></>}
     </div>
   })}</div>
 </div>
}
