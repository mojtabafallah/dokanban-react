import {useEffect,useState} from "react";
import {api,digits,number} from "./api";
import {onLive} from "./live";
import {read,save,labels} from "./receiptStorage";
export function ReceiptTools({token,id}:{token:string;id:number}){
 const [mobile,set]=useState(""),[note,tell]=useState(""),[busy,wait]=useState(false);
 const url=location.origin+"/api/track/"+token;
 return <div style={{display:"grid",gap:8}}>
 <a className="button" rel="noreferrer" target="_blank" href={url}>پیگیری سفارش</a>
 <button type="button" className="light" onClick={async()=>{
   try{if(navigator.share)await navigator.share({title:"سفارش "+number(id),url});
   else if(navigator.clipboard){await navigator.clipboard.writeText(url);tell("لینک کپی شد.")}
   else window.prompt("لینک خصوصی سفارش را کپی کنید",url)}
   catch(e){if((e as Error).name!=="AbortError")window.prompt("لینک خصوصی سفارش را کپی کنید",url)}
 }}>اشتراک‌گذاری لینک خصوصی</button>
 <small>سفارش در «سفارش‌های من» همین مرورگر ذخیره می‌شود. هرکس لینک را داشته باشد سفارش را می‌بیند. برای دسترسی در دستگاه دیگر، لینک را برای خودتان پیامک کنید.</small>
 <input type="tel" inputMode="tel" aria-label="موبایل پیگیری" placeholder="شماره موبایل (اختیاری)" value={mobile} onChange={e=>set(digits(e.target.value).trim())}/>
 <button type="button" className="light" disabled={busy||!/^09[0-9]{9}$/.test(mobile)} onClick={async()=>{
  wait(true);try{await api("track/"+token+"/sms","POST",{mobile},"buyer");tell("لینک پیگیری پیامک شد.")}catch(e){tell((e as Error).message)}finally{wait(false)}
 }}>پیامک لینک پیگیری</button>
 {note&&<p role="status">{note}</p>}
 </div>
}
export function SavedOrders({slug}:{slug:string}){
 const [,refresh]=useState(0);
 useEffect(()=>{const update=()=>refresh(n=>n+1);window.addEventListener("receipts-updated",update);return ()=>window.removeEventListener("receipts-updated",update)},[]);
 const rows=read(slug);
 return rows.length?<section><h3>سفارش‌های این مرورگر</h3>{rows.map(r=><details key={r.id} className="shopPolicies">
 <summary>سفارش {number(r.id)} · {labels[r.status]} · {number(r.total)} تومان</summary>
 <ReceiptTools token={r.tracking_token} id={r.id}/>
 </details>)}</section>:!sessionStorage.getItem("buyer")?<p>هنوز سفارشی در این مرورگر ذخیره نشده است.</p>:null
}
export function ReceiptNotice({slug,open}:{slug:string;open:()=>void}){
 const [note,tell]=useState("");
 useEffect(()=>{
   let active=true;
   async function sync(){
    const tokens=read(slug).map(x=>x.tracking_token);
    if(!tokens.length)return;
    try{
      const data=await api<{id:number;status:string}[]>("receipt-status","POST",{tokens},"buyer");
      if(!active)return;
      const rows=read(slug);
      for(const row of rows){
        const status=data.find(x=>x.id===row.id)?.status;
        if(status&&status!==row.status&&status!=="pending"){
          row.status=status;
          tell("سفارش "+number(row.id)+" "+labels[status]);
        }
      }
      save(slug,rows);window.dispatchEvent(new Event("receipts-updated"));
    }catch{/* Keep local receipts when offline. */}
   }
   void sync();
   const stop=onLive("order-paid order-cancelled",(event,id)=>{if(id&&sessionStorage.getItem("buyer"))tell("سفارش "+number(id)+" "+labels[event.slice(6)]);void sync()});
   window.addEventListener("receipts",sync);
   return ()=>{active=false;stop();window.removeEventListener("receipts",sync)}
 },[slug]);
 return note?<button style={{position:"fixed",bottom:85,zIndex:100,right:14}} onClick={()=>{tell("");open()}}>{note} · مشاهده</button>:null
}
