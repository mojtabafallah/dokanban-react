import {useState} from "react";
import {digits} from "./api";

export function usePriceTools(){
 const [sort,order]=useState(""),[min,from]=useState(""),[max,to]=useState("");
 const clean=(v:string)=>digits(v).replace(/[^0-9]/g,"").slice(0,12);
 const active=!!(sort||min||max);
 function allows(price:number){return (!min||price>=+min)&&(!max||price<=+max)}
 function compare(a:{id:number;price:number;name:string},b:typeof a){
   switch(sort){
    case "cheap":return a.price-b.price;
    case "high":return b.price-a.price;
    case "new":return b.id-a.id;
    case "old":return a.id-b.id;
    case "name":return a.name.localeCompare(b.name,"fa");
    default:return 0;
   }
 }
 const tools=<details style={{marginBlock:8,borderRadius:12,background:"var(--surface)",padding:"8px 12px"}}>
  <summary style={{cursor:"pointer",color:"var(--accent)",fontSize:13}}>مرتب‌سازی و محدوده قیمت {active?" · فعال":""}</summary>
  <div style={{display:"grid",gap:8,marginTop:8}}>
  <select value={sort} aria-label="مرتب‌سازی" onChange={e=>order(e.target.value)}>
   <option value="">پیش‌فرض</option><option value="cheap">ارزان‌ترین</option><option value="high">گران‌ترین</option>
   <option value="new">جدیدترین</option><option value="old">قدیمی‌ترین</option><option value="name">نام محصول</option>
  </select>
  <div style={{display:"flex",gap:6}}>
   <input style={{minWidth:0}} placeholder="از (تومان)" aria-label="حداقل قیمت" inputMode="numeric" value={min} onChange={e=>from(clean(e.target.value))}/>
   <input style={{minWidth:0}} placeholder="تا (تومان)" aria-label="حداکثر قیمت" inputMode="numeric" value={max} onChange={e=>to(clean(e.target.value))}/>
  </div>
  {max&&+min>+max&&<small role="alert">حداقل قیمت از حداکثر بیشتر است.</small>}
  {active&&<button type="button" className="light" onClick={()=>{from("");to("");order("")}}>پاک کردن فیلترها</button>}
  </div>
 </details>;
 return {tools,allows,compare,active,sort,min,max};
}
