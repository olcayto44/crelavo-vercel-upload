import {z} from "zod";
import {clientIpFromRequest,noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
import {supabaseAdmin} from "@/lib/supabase";
export const dynamic="force-dynamic";
const input=z.strictObject({path:z.string().min(1).max(500).regex(/^\/(?!\/)[^?#\\\x00-\x1f\x7f]*$/),source:z.string().max(253).regex(/^[a-zA-Z0-9.-]+$/),eventId:z.string().uuid()});
export async function POST(request:Request){
 if(request.headers.get("origin")!==new URL(request.url).origin)return noStoreJson({ok:false},{status:403});
 const limited=rateLimit({key:"not-found:"+clientIpFromRequest(request),limit:20,windowMs:60000});if(!limited.allowed)return rateLimitResponse(limited.resetAt);
 const reader=request.body?.getReader();if(!reader)return noStoreJson({ok:false},{status:400});const chunks:Uint8Array[]=[];let n=0;try{for(;;){const v=await reader.read();if(v.done)break;n+=v.value.length;if(n>4096){await reader.cancel();return noStoreJson({ok:false},{status:413});}chunks.push(v.value)}}finally{reader.releaseLock()}
 let raw:unknown;try{raw=JSON.parse(Buffer.concat(chunks).toString("utf8"))}catch{return noStoreJson({ok:false},{status:400})}
 const p=input.safeParse(raw);if(!p.success)return noStoreJson({ok:false},{status:400});const {path,source,eventId}=p.data;
 if(/^\/(admin|api|auth|dashboard)(\/|$)/i.test(path))return noStoreJson({ok:true,ignored:true});
 const r=await supabaseAdmin().from("analytics_events").upsert({id:eventId,anonymous_id:eventId,session_id:eventId,user_id:null,event_name:"page_not_found",path,metadata:{source:source.toLowerCase(),kind:"client_not_found"}},{onConflict:"id",ignoreDuplicates:true});
 return noStoreJson({ok:!r.error},{status:r.error?503:200});
}