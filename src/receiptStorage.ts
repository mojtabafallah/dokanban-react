type RecordItem={id:number; tracking_token:string;status:string;total:number};
export const labels:Record<string,string>={pending:"در انتظار پرداخت",paid:"تأیید شد",cancelled:"لغو شد"};
export function read(slug:string):RecordItem[]{
 try{return JSON.parse(localStorage.getItem("receipts:"+slug)??"[]")}catch{return []}
}
export function save(slug:string,rows:RecordItem[]){
 try{localStorage.setItem("receipts:"+slug,JSON.stringify(rows))}catch{/* Keep the receipt on screen. */}
}
export function remember(slug:string,r:{id:number;tracking_token?:string;status:string;total:number}){
 if(!r.tracking_token)return;
 const {id,tracking_token,status,total}=r;
 save(slug,[{id,tracking_token,status,total},...read(slug).filter(x=>x.id!==id)].slice(0,30));
 window.dispatchEvent(new Event("receipts"));
}
