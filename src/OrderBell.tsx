import {useEffect,useState,useRef} from "react";
import {api,number} from "./api";
import {alertUser,enableSound,onLive} from "./live";
import {BellRing} from "lucide-react";

export function OrderBell({pending,update}:{pending:number;update:(value:number)=>void}){
 const key=useRef<string|null>(null),pushed=useRef(false);
 const [alert,tell]=useState(""), [link,target]=useState("#orders");
 const [enabled,enable]=useState(false);
 useEffect(()=>{
   let active=true, timeout:number|undefined,seq=0;
   async function load(){
     const id=++seq;
     try{
       const data=await api<{count:number;expires:string|null;key:string|null}>("orders/pending-count");
       if(!active||id!==seq)return;
       key.current=data.key;update(data.count);
       clearTimeout(timeout);
       if(data.expires)timeout=window.setTimeout(load,Math.max(3000,Date.parse(data.expires)-Date.now()+1000));
     }catch{/* Retry on reconnect or focus. */}
   }
   void load();
   const off=onLive("order status comment",(event,id)=>{
     if(event!=="comment")void load();
     if(event!=="order"&&event!=="comment")return;
     const href=event==="order"?"#orders":"#comments";
     const text=event==="order"?"سفارش جدید شماره "+number(id!):"نظر جدید در انتظار تأیید";
     target(href);tell(text);alertUser(text,href,pushed.current&&event==="order");
   });
   window.addEventListener("pointerdown",enableSound,{once:true});
   window.addEventListener("focus",load);
   return ()=>{active=false;off();clearTimeout(timeout);window.removeEventListener("pointerdown",enableSound);window.removeEventListener("focus",load)};
 },[update]);
 return <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center",marginBottom:10}}>
 {pending>0&&<a href="#orders" className="button">{number(pending)} در انتظار پرداخت</a>}
 {!enabled&&<button className="light" onClick={async()=>{
    enableSound();enable(true);
    let ok=false;
    try{
      if("Notification" in window){
        ok=(await Notification.requestPermission())==="granted";
        if(ok&&navigator.serviceWorker){
          await navigator.serviceWorker.register("/dokban-alerts.js");
          const reg=await navigator.serviceWorker.ready;
          if(key.current&&reg.pushManager){
            const sub=await reg.pushManager.getSubscription()??await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key.current});
            await api("orders/push","POST",{endpoint:sub.endpoint});
            pushed.current=true;
          }
        }
      }
    }catch{pushed.current=false}
    tell(pushed.current?"اعلان پس‌زمینه و صدای سفارش فعال شد":ok?"اعلان و صدا هنگام باز بودن پنل فعال شد":"صدا در صفحه فعال است. اعلان سیستم به مجوز و اتصال امن نیاز دارد.");
    alertUser("صدای سفارش فعال شد","#orders");
 }}><BellRing size={16}/> فعال‌سازی صدای سفارش و اعلان</button>}
 {alert&&<div role="status"><a href={link} onClick={()=>tell("")}>{alert}</a> <button aria-label="بستن" className="light" onClick={()=>tell("")}>×</button></div>}
 </div>
}
