// Pure provider transfer contract. URLs are worker-only capabilities, never part of public plan identity.
import {z} from "zod";
import {createHash} from "node:crypto";
import {verifiedModelReferences,modelAssetKey} from "../model-media-contract";
import {preparePoyoMagi} from "../model-poyo-task-contract";
export const studioReferenceTransferBucket="studio-video-reference-test-private";
export const studioReferenceTransferOrigin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
export const studioReferenceTransferTTL=300;
const uuid=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/);
const reference=z.strictObject({itemId:uuid,version:z.number().int().positive(),role:z.enum(["character","object","environment","voice"]),mediaId:uuid,sha256:sha,kind:z.enum(["image","video","audio"]),mime:z.string(),bytes:z.number().int().positive().max(50000000),durationMs:z.number().int().nullable()});
export function studioReferenceTransferPlan(raw:unknown){
 const p=z.strictObject({owner:uuid,reservationId:uuid,quoteHash:sha,prompt:z.string().trim().min(1).max(1500),duration:z.number().int().min(4).max(30),aspect:z.enum(["16:9","9:16","1:1"]),references:z.array(reference).min(1).max(20)}).parse(raw);
 if(p.references.reduce((s,r)=>s+r.bytes,0)>50*1024*1024)throw Error("reference_total_size_limit");
 for(const r of p.references){
  if(r.role==="voice"?r.kind!=="audio":r.role==="character"?r.kind==="audio":r.kind!=="image")throw Error("reference_role_mismatch");
 }
 const assets=verifiedModelReferences(p.owner,"magi-2",p.references.map(r=>({id:r.mediaId,user_id:p.owner,model_id:"magi-2",kind:r.kind,mime:r.mime,bytes:r.bytes,object_key:modelAssetKey(p.owner,r.mediaId),state:"verified",sha256:r.sha256,duration_ms:r.durationMs})),"https://crelavo.com");
 const placeholder=preparePoyoMagi({mode:"reference",prompt:p.prompt,duration:p.duration,ratio:p.aspect,audio:true,assets},"https://crelavo.com");
 const planHash=createHash("sha256").update(JSON.stringify({version:"studio-reference-transfer-v1",...p})).digest("hex");
 return {...p,planHash,placeholder,estimatedMicroUSD:p.duration*80000,dispatchEnabled:false as const};
}
type Plan=ReturnType<typeof studioReferenceTransferPlan>;
export function studioReferenceObjectPath(plan:Plan,ref:Plan["references"][number]){
 const ext:Record<string,string>={"image/png":"png","image/jpeg":"jpg","image/webp":"webp","video/mp4":"mp4","video/quicktime":"mov","audio/mpeg":"mp3","audio/wav":"wav"};
 const suffix=ext[ref.mime];if(!suffix)throw Error("reference_mime_unverified");
 return plan.owner+"/"+plan.reservationId+"/"+plan.planHash+"/"+ref.mediaId+"/"+ref.sha256+"."+suffix;
}
export function buildStudioReferenceTransferPayload(plan:Plan,signedURLs:string[]){
 if(signedURLs.length!==plan.references.length)throw Error("reference_url_count");
 const byKind:{image:string[];video:string[];audio:string[]}={image:[],video:[],audio:[]};
 for(let i=0;i<signedURLs.length;i++){
  const r=plan.references[i],u=new URL(signedURLs[i]);
  const path="/storage/v1/object/sign/"+studioReferenceTransferBucket+"/"+studioReferenceObjectPath(plan,r);
  if(u.origin!==studioReferenceTransferOrigin||u.pathname!==path||u.username||u.password||u.hash||u.searchParams.getAll("token").length!==1||!u.searchParams.get("token")||Array.from(u.searchParams.keys()).some(k=>k!=="token"))throw Error("reference_signed_url_unverified");
  byKind[r.kind].push(u.href);
 }
 const original=plan.placeholder.body.input;
 return {url:plan.placeholder.url,body:{model:"magi-2",input:{prompt:original.prompt,duration:original.duration,resolution:original.resolution,generate_audio:original.generate_audio,aspect_ratio:original.aspect_ratio,...(byKind.image.length?{reference_image_urls:byKind.image}:{}),...(byKind.video.length?{reference_video_urls:byKind.video}:{}),...(byKind.audio.length?{reference_audio_urls:byKind.audio}:{})}},planHash:plan.planHash,dispatchEnabled:false as const};
}
