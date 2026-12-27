import {generateKeyPairSync,createPrivateKey,createPublicKey,sign} from "node:crypto";
import {existsSync,readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {resolve} from "node:path";
const dir=resolve(process.env.LIVE_STORAGE||"../dokban-laravel/storage/app/private");
mkdirSync(dir,{recursive:true});
const keyFile=resolve(dir,"order-push.pem");
if(!existsSync(keyFile)){
 const {privateKey}=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
 writeFileSync(keyFile,privateKey.export({format:"pem",type:"pkcs8"}),{mode:0o600,flag:"wx"});
}
const key=createPrivateKey(readFileSync(keyFile));
const {x,y}=createPublicKey(key).export({format:"jwk"});
const pub=Buffer.concat([Buffer.from([4]),Buffer.from(x,"base64url"),Buffer.from(y,"base64url")]).toString("base64url");
writeFileSync(resolve(dir,"order-push.pub"),pub);
const encode=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
export async function push(endpoint){
 const url=new URL(endpoint);
 if(url.protocol!=="https:"||url.port||url.username||url.password||!["fcm.googleapis.com","updates.push.services.mozilla.com","web.push.apple.com"].includes(url.hostname))return;
 const claims={aud:url.origin,exp:Math.floor(Date.now()/1000)+3600};
 if(process.env.VAPID_CONTACT)claims.sub=process.env.VAPID_CONTACT;
 const data=encode({typ:"JWT",alg:"ES256"})+"."+encode(claims);
 const token=data+"."+sign("sha256",Buffer.from(data),{key,dsaEncoding:"ieee-p1363"}).toString("base64url");
 const response=await fetch(endpoint,{method:"POST",redirect:"error",signal:AbortSignal.timeout(8000),headers:{
  Authorization:"vapid t="+token+", k="+pub,TTL:"180",Urgency:"high"
 }});
 if(!response.ok)console.warn("Push provider status",response.status);
 await response.body?.cancel();
}
