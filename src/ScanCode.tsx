import {useState} from "react";
import {ScanLine} from "lucide-react";

async function recognize(file:File){
  const bitmap=await createImageBitmap(file);
  const canvas=document.createElement("canvas");
  const scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));
  canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext("2d",{willReadFrequently:true})!;
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  bitmap.close();
  const {MultiFormatReader,BinaryBitmap,HybridBinarizer,RGBLuminanceSource,DecodeHintType}=await import("@zxing/library");
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  const gray=new Uint8ClampedArray(canvas.width*canvas.height);
  for(let i=0;i<gray.length;i++)gray[i]=(pixels[4*i]+2*pixels[4*i+1]+pixels[4*i+2])>>2;
  const source=new RGBLuminanceSource(gray,canvas.width,canvas.height);
  return new MultiFormatReader().decode(new BinaryBitmap(new HybridBinarizer(source)),new Map([[DecodeHintType.TRY_HARDER,true]])).getText().trim();
}
export function ScanCode({accept,product=false}:{accept:(text:string)=>void;product?:boolean}){
  const [busy,wait]=useState(false);
  const [note,set]=useState("");
  return <div>
    <label className="scanCapture"><ScanLine size={20}/>{busy?"خواندن بارکد…":"اسکن با دوربین"}
      <input hidden disabled={busy} type="file" capture="environment" accept="image/*" onChange={async e=>{
        const file=e.target.files?.[0];e.target.value="";
        if(!file)return;
        wait(true);set("");
        try{
          const text=await recognize(file);
          if(!/^[a-zA-Z0-9._-]{1,64}$/.test(text) && !(product && /[?&]product=\d+/.test(text)))throw Error();
          accept(text);
        }catch{set("کد خوانده نشد. از نزدیک با نور کافی عکس بگیرید یا کد را تایپ کنید.")}
        finally{wait(false)}
      }}/>
    </label>
    {note&&<small role="alert">{note}</small>}
  </div>
}
