import {z} from "zod";
const uuid=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/),operation=z.enum(["enhance","background","object","subtitles"]);
const origin="https://yahegfagwxvixjnybkaw.supabase.co";
export const specialDeliveryBucket="studio-video-edit-special-results";
export const specialDeliveryMeta=z.strictObject({id:uuid,operation,sourceSha:sha,sha256:sha,bytes:z.number().int().min(1).max(50000000),durationMs:z.number().int().min(1).max(31000),mime:z.enum(["video/mp4","video/webm","application/x-subrip"]),path:z.string(),captionCount:z.number().int().min(0).max(500)});
export type SpecialDeliveryMeta=z.infer<typeof specialDeliveryMeta>;
const ext=(op:SpecialDeliveryMeta["operation"])=>op==="background"?"webm":op==="subtitles"?"srt":"mp4";
const mime=(op:SpecialDeliveryMeta["operation"])=>op==="background"?"video/webm":op==="subtitles"?"application/x-subrip":"video/mp4";
const integer=z.number().int().positive().max(50000000);
const rSchema=z.object({id:uuid,user_id:uuid,project_id:uuid,asset_id:uuid,operation,state:z.literal("settled"),source_sha256:sha,estimated_micro_usd:integer});
const aSchema=z.object({reservation_id:uuid,task_id:uuid,object_path:z.string(),sha256:sha,bytes:integer,width:integer,height:integer,duration_ms:z.number().int().min(1).max(31000),mime:z.string(),proof_version:z.literal(1)});
const pSchema=z.object({asset_id:uuid,user_id:uuid,project_id:uuid,sha256:sha,width:integer,height:integer,duration_ms:z.number().int().min(1).max(31000),proof_version:z.literal(1)});
const cSchema=z.object({reservation_id:uuid,task_id:uuid,actual_micro_usd:integer,evidence:z.string().regex(/^fal-billing-event:[a-f0-9]{64}$/),outcome:z.literal("delivered")});
const jSchema=z.object({reservation_id:uuid,provider_task_id:uuid,state:z.literal("completed_review")});
const vSchema=z.object({reservation_id:uuid,operation,task_id:uuid,source_sha256:sha,result_sha256:sha,technical_verified:z.literal(true),audio_preserved:z.literal(true),semantic_verified:z.boolean(),review_method:z.enum(['semantic_review','machine_fidelity_v2']).default('semantic_review'),alpha_samples:z.number().int().min(0).max(30),alpha_mixed:z.number().int().min(0).max(30),caption_count:z.number().int().min(0).max(500)});
export function verifiedSpecialDelivery(rRaw:unknown,aRaw:unknown,pRaw:unknown,cRaw:unknown,jRaw:unknown,vRaw:unknown,owner:string,project:string){
 const r=rSchema.parse(rRaw),a=aSchema.parse(aRaw),p=pSchema.parse(pRaw),c=cSchema.parse(cRaw),j=jSchema.parse(jRaw),v=vSchema.parse(vRaw);uuid.parse(owner);uuid.parse(project);
 const path=owner+"/"+project+"/"+r.id+"."+ext(r.operation);
 if(r.user_id!==owner||r.project_id!==project||p.user_id!==owner||p.project_id!==project||p.asset_id!==r.asset_id||p.sha256!==r.source_sha256||[a.reservation_id,c.reservation_id,j.reservation_id,v.reservation_id].some(x=>x!==r.id)||[c.task_id,j.provider_task_id,v.task_id].some(x=>x!==a.task_id)||v.operation!==r.operation||v.source_sha256!==r.source_sha256||v.result_sha256!==a.sha256||c.actual_micro_usd>r.estimated_micro_usd||a.object_path!==path||a.mime!==mime(r.operation)||Math.abs(a.duration_ms-p.duration_ms)>500||a.width!==p.width||a.height!==p.height)throw Error("special_result_scope");
 if(!(v.review_method==="semantic_review"&&v.semantic_verified||v.review_method==="machine_fidelity_v2"&&r.operation==="enhance"&&!v.semantic_verified))throw Error("special_review_method");
 if(r.operation==="background"?(v.alpha_samples<3||v.alpha_mixed>v.alpha_samples||v.alpha_mixed<Math.ceil(v.alpha_samples*.67)||v.caption_count!==0):v.alpha_samples!==0||v.alpha_mixed!==0)throw Error("special_result_alpha");
 if(r.operation==="subtitles"?(a.bytes>250000||v.caption_count<1):a.bytes<32||v.caption_count!==0)throw Error("special_result_format");
 return specialDeliveryMeta.parse({id:r.id,operation:r.operation,sourceSha:r.source_sha256,sha256:a.sha256,bytes:a.bytes,durationMs:a.duration_ms,mime:a.mime,path,captionCount:v.caption_count});
}
export function checkedSpecialDeliveryUrl(raw:unknown,owner:string,project:string,url:string){
 const r=specialDeliveryMeta.parse(raw),u=new URL(url);uuid.parse(owner);uuid.parse(project);
 if(r.path!==owner+"/"+project+"/"+r.id+"."+ext(r.operation)||r.mime!==mime(r.operation)||u.origin!==origin||u.username||u.password||u.hash||u.pathname!=="/storage/v1/object/sign/"+specialDeliveryBucket+"/"+r.path||[...u.searchParams.keys()].length!==1||!u.searchParams.get("token"))throw Error("special_result_url_scope");
 return u;
}
