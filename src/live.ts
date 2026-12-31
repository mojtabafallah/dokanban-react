type Listener=(event:string,id?:number)=>void;
const topics=new Set<string>();
const listeners=new Set<Listener>();
let socket:WebSocket|undefined, retry=1000, opened=false;
function sync(){
 if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify([...topics].slice(-150)));
}
function emit(event:string,id?:number){
 for(const fn of listeners)fn(event,id);
}
function connect(){
 const secure=location.protocol==="https:";
 socket=new WebSocket((secure?"wss://"+location.host:"ws://"+location.hostname+(import.meta.env.DEV?":8790":location.port?":"+location.port:""))+"/live");
 socket.onopen=()=>{sync();retry=1000;if(opened)emit("resume");opened=true};
 socket.onmessage=e=>{const data=JSON.parse(e.data);emit(data.event,data.order)};
 socket.onclose=()=>{window.setTimeout(connect,retry);retry=Math.min(30000,retry*2)};
}
export function subscribe(value:string|null){
 if(!value)return;
 const count=topics.size;
 for(const topic of value.split(","))if(/^[a-f0-9]{64}$/.test(topic))topics.add(topic);
 if(!socket)connect();else if(topics.size!==count)sync();
}
export function onLive(events:string,callback:Listener){
 const list=events.split(" ");
 const handle:Listener=(event,id)=>{if(event==="resume"||list.includes(event))callback(event,id)};
 listeners.add(handle);
 return ()=>{listeners.delete(handle)};
}
let audio:AudioContext|undefined;
export function enableSound(){
 if(!window.AudioContext)return;
 try{
   if(!audio||audio.state==="closed")audio=new AudioContext();
   if(audio.state!=="running")return audio.resume().catch(()=>{});
 }catch{/* System alerts still work when audio is unavailable. */}
}
export async function playOrderSound(){
 const startTime=Date.now();
 if(audio?.state!=="running")await enableSound();
 if(audio?.state==="running" && Date.now()-startTime<15000){
   const ctx=audio;
   [740,988,740].forEach((freq,i)=>{
    const tone=ctx.createOscillator(),gain=ctx.createGain(),start=ctx.currentTime+i*.24;
    tone.frequency.value=freq;gain.gain.setValueAtTime(.18,start);
    gain.gain.exponentialRampToValueAtTime(.001,start+.32);
    tone.connect(gain).connect(ctx.destination);tone.start(start);tone.stop(start+.33);
   });
 }
}
export function alertUser(text:string,href:string,push=false){
 if(audio)void playOrderSound();
 if(!push&&"Notification" in window&&Notification.permission==="granted"){
   try{const n=new Notification("دکان‌بان",{body:text,dir:"rtl",silent:false});n.onclick=()=>{window.focus();location.href=href;n.close()}}
   catch{void navigator.serviceWorker?.ready.then(r=>r.showNotification("دکان‌بان",{body:text,dir:"rtl",data:href,silent:false}))}
 }
}
