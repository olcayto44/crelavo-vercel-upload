import {createHash} from "node:crypto";
import {exclusiveAcceptedPoses} from "@/lib/studio-agent/exclusive-poses.server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(_req:Request,{params}:{params:Promise<{slug:string;pose:string}>}){
 const {slug,pose}=await params;const id=slug+"/"+pose;
 if(!Object.hasOwn(exclusiveAcceptedPoses,id))return new Response(null,{status:404});
 const p=exclusiveAcceptedPoses[id],key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!key)return new Response(null,{status:503});
 try{
 const base="https://yahegfagwxvixjnybkaw.supabase.co/storage/v1/object/authenticated/studio-private/";
 const r=await fetch(base+p.path,{headers:{Authorization:"Bearer "+key,apikey:key},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(12000)});
 if(!r.ok||!r.body)return new Response(null,{status:503});
 const reader=r.body.getReader();const parts:Buffer[]=[];let bytes=0;
 try{for(;;){const x=await reader.read();if(x.done)break;bytes+=x.value.length;if(bytes>p.bytes)throw Error("size");parts.push(Buffer.from(x.value));}}finally{await reader.cancel().catch(()=>{});}
 const b=Buffer.concat(parts,bytes);
 if(bytes!==p.bytes||createHash("sha256").update(b).digest("hex")!==p.sha256)return new Response(null,{status:503});
 return new Response(new Uint8Array(b),{headers:{"Content-Type":p.mime,"Content-Length":String(bytes),"Cache-Control":"public, max-age=3600, s-maxage=86400","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex"}});
 }catch{return new Response(null,{status:503});}
}
