import {useEffect,useState} from "react";
import {api} from "./api";

export type Favorite = {id:number;name:string;slug:string;store:string;image?:string;price:number;available:boolean;rating?:number;rating_count:number};
const key="favorites:all-stores";
function guestIds():number[]{
 const ids=new Set<number>();
 for(const name of Object.keys(localStorage).filter(k=>k.startsWith("favorites:"))){
   try{
    const list=JSON.parse(localStorage.getItem(name)??"[]");
    if(Array.isArray(list))for(const id of list)if(Number.isSafeInteger(id)&&id>0)ids.add(id);
   }catch{/* Ignore invalid legacy entries. */}
 }
 return [...ids];
}
function persist(ids:number[]){
 localStorage.setItem(key,JSON.stringify(ids));
 for(const name of Object.keys(localStorage))if(name.startsWith("favorites:")&&name!==key)localStorage.removeItem(name);
}
export function useFavorites(buyer:string){
 const [items,set]=useState<Favorite[]>([]);
 const [busy,wait]=useState(true);
 const [error,warn]=useState("");
 const [revision,retry]=useState(0);
 const [owner,change]=useState(buyer);
 if(owner!==buyer){change(buyer);set([]);wait(true);warn("")}
 useEffect(()=>{
   let active=true;
   async function load(){
     const ids=guestIds();
     if(!buyer&&!ids.length){if(active){set([]);wait(false)}return}
     const path=buyer?"favorites/sync":"favorites/list";
     let rows:Favorite[]=[];
     for(let i=0;i<Math.max(1,ids.length);i+=1000){
       const data=await api<Favorite[]>(path,"POST",{ids:ids.slice(i,i+1000)},"buyer");
       if(!active)return;
       rows=buyer?data:rows.concat(data);
     }
     if(buyer&&ids.length)persist([]);
     set(rows);
   }
   void load().catch(()=>{if(active)warn("دریافت علاقه‌مندی‌ها انجام نشد.")}).finally(()=>{if(active)wait(false)});
   return ()=>{active=false};
 },[buyer,revision]);
 function reload(){warn("");wait(true);retry(n=>n+1)}
 const saved=new Set(items.map(x=>x.id));
 async function toggle(id:number,slug:string){
   if(busy)return;
   wait(true);warn("");
   try{
     if(buyer){
       const path="shops/"+encodeURIComponent(slug)+"/favorites";
       if(saved.has(id))await api(path+"/"+id,"DELETE",undefined,"buyer");
       else await api(path,"POST",{ids:[id]},"buyer");
     }else{
       const ids=guestIds().filter(n=>n!==id);
       persist(saved.has(id)?ids:[id,...ids]);
     }
     reload();
   }catch{warn("ذخیره تغییر انجام نشد.");wait(false)}
 }
 return {items,busy,error,saved,toggle,reload};
}
