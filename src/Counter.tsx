import {usePriceTools} from "./PriceTools";
import {ScanCode} from "./ScanCode";
import {useState,useRef} from "react";
import {api,number,digits,type Product} from "./api";
import {Photo} from "./Photo";
import {normalizeSearch} from "./catalogSearch";
import {Trash2} from "lucide-react";
import "./counter.css";

type Line={product_id:number;variant_id:number|null;quantity:number};
type Quote={total:number;request_id:string;lines:{item:string;subtotal:number}[]};
type ImportRow={name:string;barcode?:string;stock:string;price:string;description:string};
type Props={items:Product[];refresh:()=>Promise<void>};
export function Counter({items,refresh}:Props){
 const pricing=usePriceTools();
 const [discount,reduce]=useState("");
 const [q,setQ]=useState("");
 const input=useRef<HTMLInputElement>(null);
 const [lines,set]=useState<Line[]>([]);
 const [quote,review]=useState<Quote>();
 const [note,show]=useState("");
 const [busy,wait]=useState(false);
 const choices=items.filter(p=>p.is_available).flatMap(p=>(p.variants.length?p.variants:[null]).map(v=>({
    p,v,label:[p.name,...Object.values(v?.options??{})].join(" · "),reserved:(v??p).reserved??0,stock:Math.max(0,(v??p).stock-((v??p).reserved??0)),price:v?.price??p.price
 })));
 const term=digits(q.trim());
 const productId=term.match(/[?&]product=(\d+)/)?.[1];
 const found=choices.filter(({p,v,label})=>productId ? p.id===+productId : [String(p.id),p.barcode,v?.sku].includes(term)||normalizeSearch(term).split(" ").every(w=>normalizeSearch(label).includes(w)));
 const sorted=found.filter(c=>pricing.allows(c.price)).sort((a,b)=>Number(b.stock>0)-Number(a.stock>0)||pricing.compare({...a.p,price:a.price},{...b.p,price:b.price}));
 function change(next:Line[]){reduce("");review(undefined);set(next);show("")}
 function pick(c:typeof choices[number]){
   const id=c.v?.id??null;
   const existing=lines.find(l=>l.product_id===c.p.id&&l.variant_id===id);
   if((existing?.quantity??0)>=c.stock){show("موجودی بیشتری ثبت نشده است.");return}
   change(existing?lines.map(l=>l===existing?{...l,quantity:l.quantity+1}:l):[...lines,{product_id:c.p.id,variant_id:id,quantity:1}]);
   setQ("");if(!window.matchMedia("(pointer:coarse)").matches)input.current?.focus();
 }
 async function finish(){
    if(busy||!lines.length)return;
    wait(true);show("");
    try{
       if(!quote){review(await api<Quote>("counter","POST",{items:lines}));return}
       const receipt=await api<{id:number;total:number}>("counter","POST",{items:lines,total:quote.total-Number(discount),counter_discount:Number(discount),request_id:quote.request_id});
       change([]);show("فروش شماره "+number(receipt.id)+" ثبت شد · "+number(receipt.total)+" تومان");
       await refresh();
    }catch(e){show((e as Error).message)}finally{wait(false)}
 }
 return <div className="counter">
   <label>نام، کد کالا یا بارکد
   <input ref={input} placeholder="بارکدخوان را وصل کنید یا تایپ کنید" disabled={busy} value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{
      if(e.key!=="Enter"||!term)return;
      const exact=found.filter(c=>c.p.barcode===term||c.v?.sku===term);
      const group=exact.length?exact:found;
      if(group.length===1)pick(group[0]);else show(group.length?"مدل دقیق را انتخاب کنید.":"محصول پیدا نشد.");
   }}/></label>
   {!busy&&<ScanCode product accept={value=>{setQ(value);show("")}}/>}
   {!quote && <small>قیمت‌ها قبل از تخفیف هستند. پیش از دریافت وجه مبلغ نهایی را محاسبه کنید.</small>}
   {(!lines.length||term)&&pricing.tools}
   {(!lines.length||term)&&<div className="counterChoices">
     {sorted.slice(0,100).map(c=><button className="light" disabled={!c.stock||busy} key={c.p.id+"-"+c.v?.id} onClick={()=>pick(c)}>
       <Photo item={c.p} index={(c.v?.photo??1)-1}/><span>{c.label}<small>{c.stock?number(c.price)+" تومان":c.reserved?"رزرو شده":"ناموجود"}</small></span>
     </button>)}
     {!sorted.length&&<p>کالای قابل فروش پیدا نشد.</p>}
   </div>}
   {lines.length>0&&<section className="note">
      <strong>سبد فروش حضوری</strong>
      {lines.map((l,i)=><div className="counterLine" key={l.product_id+"-"+l.variant_id}>
         <span>{choices.find(c=>c.p.id===l.product_id&&(c.v?.id??null)===l.variant_id)?.label}
         {quote&&<small>{number(quote.lines[i].subtotal)} تومان</small>}</span>
         <input type="number" aria-label="تعداد" min={1} max={1000} disabled={busy} value={l.quantity} onChange={e=>change(lines.map(a=>a===l?{...l,quantity:+e.target.value}:a))}/>
         <button className="light" aria-label="حذف کالا" disabled={busy} onClick={()=>change(lines.filter(a=>a!==l))}><Trash2 size={18}/></button>
      </div>)}
      {quote&&<p>مبلغ نهایی با احتساب جشنواره · <b>{number(quote.total)} تومان</b></p>}
      {quote&&<><label>تخفیف توافقی (تومان)<input inputMode="numeric" value={discount} disabled={busy} placeholder="۰" onChange={e=>reduce(digits(e.target.value).replace(/[^0-9]/g,"").slice(0,12))}/></label>{+discount>quote.total?<p role="alert">تخفیف بیشتر از مبلغ فروش است.</p>:<strong>مبلغ دریافتی · {number(quote.total-Number(discount))} تومان</strong>}</>}
      <button className="completeSale" disabled={busy||!!quote&&+discount>quote.total||lines.some(l=>l.quantity<1)} onClick={finish}>{quote?"وجه را دریافت کردم، ثبت فروش و تحویل":"محاسبه مبلغ نهایی"}</button>
      {quote&&<button disabled={busy} className="light" onClick={()=>{reduce("");review(undefined)}}>بازبینی مجدد</button>}
   </section>}
   <p role="status">{note}</p>
 </div>
}
export function ImportCatalog({refresh}:Pick<Props,"refresh">){
 const [rows,set]=useState<ImportRow[]>([]);
 const [busy,wait]=useState(false);
 const [message,tell]=useState("");
 async function run(file?:File){
   if(busy)return;
   wait(true);tell("");
   try{
      if(file){
        set([]);const form=new FormData();form.append("file",file);
        set((await api<{rows:ImportRow[]}>("catalog/preview","POST",form)).rows);
      }else{
        const result=await api<{count:number}>("catalog/import","POST",{rows});
        set([]);tell(number(result.count)+" محصول ثبت شد.");await refresh();
      }
   }catch(e){tell((e as Error).message)}finally{wait(false)}
 }
 return <section className="note counter">
  <h3>ثبت گروهی کالا با اکسل</h3>
  <p>ستون‌ها به‌ترتیب نام، قیمت به تومان، موجودی، بارکد اختیاری و توضیحات اختیاری هستند. ردیف اول عنوان است. در اولین برگه تا ۳۰۰ کالای ساده وارد کنید. ترتیب ستون‌ها را حفظ کنید و بارکد را متنی ذخیره کنید.</p>
  <a href="/api/catalog-template.xlsx" download>دریافت نمونه اکسل</a>
  <input type="file" accept=".xlsx" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void run(f);e.target.value=""}}/>
  {rows.length>0&&<>
    <div style={{maxHeight:360,overflow:"auto"}}><table><thead><tr><th>نام</th><th>قیمت به تومان</th><th>تعداد</th><th>بارکد</th></tr></thead>
    <tbody>{rows.map((r,i)=><tr key={i}><td>{r.name}</td><td>{number(+r.price)}</td><td>{number(+r.stock)}</td><td>{r.barcode}</td></tr>)}</tbody></table></div>
    <button disabled={busy} onClick={()=>run()}>تأیید و ثبت {number(rows.length)} محصول</button>
    <button className="light" disabled={busy} onClick={()=>set([])}>انصراف</button>
  </>}
  <p role="status">{message}</p>
 </section>
}
