// Exact source/mask identity for the tested Bria mask model. Preparation only.
// Does not dispatch, reserve credit, release a tariff or expose a signed URL to clients.
import {createHash} from "node:crypto";
import {z} from "zod";
export const objectMaskModel="bria/bria_video_eraser/erase/mask";
const uuid=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/);
const media=z.strictObject({asset:uuid,sha256:sha,width:z.number().int().min(1).max(1280),height:z.number().int().min(1).max(1280),durationMs:z.number().int().min(500).max(5000),fps:z.number().min(1).max(30.1),bytes:z.number().int().min(32).max(50000000),hasAudio:z.boolean()});
const scope=z.strictObject({owner:uuid,project:uuid,id:uuid,source:media,mask:media,maskProofSha:sha,quoteHash:sha});
const digest=(v:unknown)=>createHash("sha256").update(JSON.stringify(v)).digest("hex");
export function objectMaskIdentity(raw:unknown){
 const r=scope.parse(raw),a=r.source,b=r.mask;
 if(a.asset===b.asset||a.sha256===b.sha256||b.hasAudio||a.width!==b.width||a.height!==b.height||a.width*a.height>921600||Math.abs(a.durationMs-b.durationMs)>Math.ceil(1000/a.fps)+50||Math.abs(a.fps-b.fps)>.1)throw Error("object_mask_geometry");
 return {r,model:objectMaskModel,requestHash:digest({version:"object-mask-request-v1",model:objectMaskModel,...r})};
}
export function prepareObjectMaskPayload(raw:unknown,sourceUrl:string,maskUrl:string){
 const {r,model,requestHash}=objectMaskIdentity(raw),origin="https://yahegfagwxvixjnybkaw.supabase.co",prefix="/storage/v1/object/sign/studio-video-edit-transfer/"+r.owner+"/"+r.project+"/"+r.id+"/";
 const checked=(value:string,path:string)=>{const u=new URL(value);if(u.origin!==origin||u.username||u.password||u.hash||u.pathname!==prefix+path||[...u.searchParams.keys()].length!==1||!u.searchParams.get("token"))throw Error("object_mask_private_scope");return u.href;};
 return {model,requestHash,input:{video_url:checked(sourceUrl,r.source.sha256+".mp4"),mask_video_url:checked(maskUrl,"mask-"+r.mask.sha256+".mp4"),auto_trim:false,preserve_audio:true,output_container_and_codec:"mp4_h264"},dispatchEnabled:false as const};
}
