import {z} from "zod";
import {createHash} from "node:crypto";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",sha=z.string().regex(/^[a-f0-9]{64}$/),uuid=z.string().uuid();
const row=z.object({id:uuid,user_id:uuid,project_id:uuid,operation:z.enum(["narration","avatar_video","audio_lipsync","video_translate"]),state:z.literal("settled"),approval_hash:sha,identity_binding:uuid.nullable(),artifact_sha:sha,artifact_bytes:z.number().int().min(32).max(50000000),artifact_path:z.string(),provider_request_id:z.string().min(1).max(160)});
export function mediaDeliveryBinding(raw:unknown,owner:string,job:string){
 const p=row.parse(raw),mime=p.operation==="narration"?"audio/mpeg":"video/mp4",ext=p.operation==="narration"?"mp3":"mp4";
 const path=p.user_id+"/"+p.project_id+"/"+p.id+"/"+p.artifact_sha+"."+ext;
 if(p.user_id!==owner||p.id!==job||p.artifact_path!==path||p.artifact_bytes>(ext==="mp3"?15000000:50000000))throw Error("delivery_binding_invalid");
 return {...p,path,mime,ext};
}
export function validateMediaSignedURL(raw:string,path:string){
 const u=new URL(raw);
 if(u.origin!==origin||u.pathname!=="/storage/v1/object/sign/studio-media-results-private/"+path||u.username||u.password||u.hash||u.searchParams.getAll("token").length!==1||!u.searchParams.get("token")||[...u.searchParams.keys()].some(x=>x!=="token"))throw Error("signed_scope_invalid");
 return u.href;
}
export async function verifyMediaSignedRead(raw:string,p:ReturnType<typeof mediaDeliveryBinding>,send:typeof fetch=fetch){
 const url=validateMediaSignedURL(raw,p.path);
 const res=await send(url,{method:"GET",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000)});
 if(!res.ok||res.headers.get("content-type")?.split(";")[0].trim()!==p.mime||!res.body)throw Error("media_read_failed");
 const reader=res.body.getReader(),hash=createHash("sha256");let length=0;
 try{for(;;){const x=await reader.read();if(x.done)break;length+=x.value.length;if(length>p.artifact_bytes)throw Error("media_size_changed");hash.update(x.value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 if(length!==p.artifact_bytes||hash.digest("hex")!==p.artifact_sha)throw Error("media_integrity_changed");
}
