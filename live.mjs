import {push} from "./push.mjs";
import {WebSocketServer, WebSocket} from "ws";
import {createSocket} from "node:dgram";

// No credentials, chat text or order details travel through the relay.
const wss=new WebSocketServer({host:process.env.LIVE_HOST||"127.0.0.1",port:8790,path:"/live",maxPayload:16384,
 verifyClient:({origin,req})=>{try{return new URL(origin).hostname===new URL("http://"+req.headers.host).hostname}catch{return false}}});
wss.on("connection",ws=>{
 ws.topics=new Set();
 ws.alive=true;
 ws.on("error",()=>ws.terminate());
 ws.on("pong",()=>ws.alive=true);
 ws.on("message",raw=>{
   try{
    const list=JSON.parse(raw.toString());
    if(!Array.isArray(list)||list.length>160||list.some(t=>typeof t!=="string"||!/^[a-f0-9]{64}$/.test(t)))return ws.close(1008);
    ws.topics=new Set(list);
   }catch{ws.close(1008)}
 });
});
setInterval(()=>{for(const ws of wss.clients){
 if(!ws.alive){ws.terminate();continue}
 ws.alive=false;ws.ping();
}},30000);
const bus=createSocket("udp4");
bus.on("message",raw=>{
 try{
  const {topic,event,order,endpoint}=JSON.parse(raw.toString());
  if(endpoint){void push(endpoint).catch(()=>console.warn("Push unavailable"));return}
  for(const ws of wss.clients)if(ws.readyState===WebSocket.OPEN&&ws.topics.has(topic))ws.send(JSON.stringify({event,order}));
 }catch{}
});
bus.bind(8791,"127.0.0.1");
wss.on("listening",()=>console.log("Live relay ready on 8790"));
