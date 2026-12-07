import {z} from "zod";
export const editResultOrigin="https://yahegfagwxvixjnybkaw.supabase.co";
const uuid=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/);
const row=z.object({id:uuid,user_id:uuid,project_id:uuid,operation:z.literal("upscale"),target:z.enum(["1080p","2k","4k"]),state:z.literal("settled"),estimated_micro_usd:z.number().int().positive().max(144000)});
const artifact=z.object({reservation_id:uuid,task_id:uuid,object_path:z.string(),sha256:sha,bytes:z.number().int().min(32).max(50000000),width:z.number().int().positive().max(7680),height:z.number().int().positive().max(7680),duration_ms:z.number().int().positive().max(5500),mime:z.literal("video/mp4"),proof_version:z.literal(1)});
const receipt=z.object({reservation_id:uuid,task_id:uuid,actual_micro_usd:z.number().int().positive(),evidence:z.string().regex(/^fal-billing-event:[a-f0-9]{64}$/),outcome:z.literal("delivered")});
const attempt=z.object({reservation_id:uuid,provider_task_id:uuid,state:z.literal("completed_review")});
export function verifiedLiveEditResult(raw:unknown,aRaw:unknown,cRaw:unknown,jRaw:unknown,owner:string,project:string){
 const r=row.parse(raw),a=artifact.parse(aRaw),c=receipt.parse(cRaw),j=attempt.parse(jRaw);uuid.parse(owner);uuid.parse(project);
 if(r.user_id!==owner||r.project_id!==project||[a.reservation_id,c.reservation_id,j.reservation_id].some(x=>x!==r.id)||a.task_id!==c.task_id||a.task_id!==j.provider_task_id||c.actual_micro_usd>r.estimated_micro_usd||a.object_path!==owner+"/"+project+"/"+r.id+".mp4")throw Error("result_scope");
 const edge={"1080p":1080,"2k":1440,"4k":2160}[r.target];if(Math.abs(Math.min(a.width,a.height)-edge)>2)throw Error("result_geometry");
 return {id:r.id,target:r.target,sha256:a.sha256,bytes:a.bytes,durationMs:a.duration_ms,width:a.width,height:a.height,mime:a.mime,path:a.object_path};
}
export const publicEditResult=z.strictObject({id:uuid,target:z.enum(["1080p","2k","4k"]),sha256:sha,bytes:z.number().int().min(32).max(50000000),durationMs:z.number().int().positive().max(5500),width:z.number().int().positive().max(7680),height:z.number().int().positive().max(7680),mime:z.literal("video/mp4"),path:z.string()});
export type PublicEditResult=z.infer<typeof publicEditResult>;
export function checkedLiveEditUrl(raw:unknown,owner:string,project:string,url:string){
 const r=publicEditResult.parse(raw);uuid.parse(owner);uuid.parse(project);
 if(r.path!==owner+"/"+project+"/"+r.id+".mp4")throw Error("result_scope");
 const u=new URL(url);
 if(u.origin!==editResultOrigin||u.username||u.password||u.hash||u.pathname!=="/storage/v1/object/sign/studio-video-edit-results/"+r.path||[...u.searchParams.keys()].length!==1||!u.searchParams.get("token"))throw Error("result_url_scope");
 return u;
}
