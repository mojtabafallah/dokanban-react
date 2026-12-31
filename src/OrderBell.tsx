import {useEffect,useState,useRef} from "react";
import {api,number} from "./api";
import {alertUser,enableSound,onLive} from "./live";
import {BellRing} from "lucide-react";

const soundKey="dokban.orderSound";
function permission(){
 return "Notification" in window ? Notification.permission : "unsupported";
}
function soundSaved(){
 try{return localStorage.getItem(soundKey)==="on"}catch{return false}
}

export function OrderBell({pending,update}:{pending:number;update:(value:number)=>void}){
 const [key,setKey]=useState<string|null>(null),pushed=useRef(false);
 const [alert,tell]=useState(""), [link,target]=useState("#orders");
 const [access,setAccess]=useState(permission);
 const [saved,save]=useState(soundSaved);
 const [asking,ask]=useState(false);
 const enabled=access==="granted"||saved;

 useEffect(()=>{
   const refresh=()=>setAccess(permission());
   window.addEventListener("focus",refresh);
   return ()=>window.removeEventListener("focus",refresh);
 },[]);

 useEffect(()=>{
   if(!enabled)return;
   enableSound();
   // A new document may need a normal user gesture to resume Web Audio.
   const events=["click","keydown","touchend"];
   events.forEach(event=>window.addEventListener(event,enableSound,{capture:true,once:true}));
   return ()=>events.forEach(event=>window.removeEventListener(event,enableSound,true));
 },[enabled]);

 useEffect(()=>{
   if(access!=="granted"||!navigator.serviceWorker)return;
   let active=true;
   async function restore(){
     await navigator.serviceWorker.register("/dokban-alerts.js");
     const reg=await navigator.serviceWorker.ready;
     if(!active||!key||!reg.pushManager)return;
     const existing=await reg.pushManager.getSubscription();
     if(!active)return;
     const sub=existing??await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
     if(!active)return;
     await api("orders/push","POST",{endpoint:sub.endpoint});
     if(active)pushed.current=true;
   }
   void restore().catch(()=>{if(active)pushed.current=false});
   return ()=>{active=false;pushed.current=false};
 },[access,key]);
 useEffect(()=>{
   let active=true, timeout:number|undefined,seq=0;
   async function load(){
     const id=++seq;
     try{
       const data=await api<{count:number;expires:string|null;key:string|null}>("orders/pending-count");
       if(!active||id!==seq)return;
       setKey(data.key);update(data.count);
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

   window.addEventListener("focus",load);
   return ()=>{active=false;off();clearTimeout(timeout);window.removeEventListener("focus",load)};
 },[update]);
 return <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center",marginBottom:10}}>
 {pending>0&&<a href="#orders" className="button">{number(pending)} در انتظار پرداخت</a>}
 {(!enabled||access==="default")&&<button className="light" disabled={asking} onClick={async()=>{
    enableSound();
    save(true);
    try{localStorage.setItem(soundKey,"on")}catch{/* Storage may be disabled. */}
    ask(true);
    try{
      if(permission()==="default")await Notification.requestPermission();
    }catch{/* Sound remains available without system notifications. */}
    finally{ask(false);setAccess(permission())}
    target("#orders");
    tell(permission()==="granted"?"صدای سفارش و اعلان فعال شد":"صدای سفارش فعال شد. برای اعلان سیستم، مجوز سایت را در مرورگر فعال کنید.");
 }}><BellRing size={16}/>{enabled?"فعال‌سازی اعلان":"فعال‌سازی صدای سفارش و اعلان"}</button>}
 {alert&&<div role="status"><a href={link} onClick={()=>tell("")}>{alert}</a> <button aria-label="بستن" className="light" onClick={()=>tell("")}>×</button></div>}
 </div>
}
