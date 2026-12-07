import {createHash} from "node:crypto";
import {z} from "zod";
import {videoEditWorkerOrigin} from "./studio-video-edit-worker-config.ts";
const isolatedOrigin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const model="fal-ai/bytedance-upscaler",endpoint="https://queue.fal.run/"+model;
const id=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/);
const planSchema=z.strictObject({reservationId:id,owner:id,projectId:id,sourceSha:sha,quoteHash:sha,target:z.enum(["1080p","2k","4k"]),operation:z.enum(["enhance","upscale"])});
type Send=typeof fetch;
// Canonical path/hash is available before a transfer URL is signed. The worker
// must still validate the actual signed URL and reverify bytes before dispatch.
export function prepareVideoEditRequestIdentity(raw:unknown,origin=isolatedOrigin){
 const p=planSchema.parse(raw);
 if(origin!==isolatedOrigin&&(origin!=="https://yahegfagwxvixjnybkaw.supabase.co"||p.operation!=="upscale"))throw Error("edit_operation_not_released");
 const expected="/storage/v1/object/sign/studio-video-edit-transfer/"+p.owner+"/"+p.projectId+"/"+p.reservationId+"/"+p.sourceSha+".mp4";
 const settings={target_resolution:p.target,target_fps:30,enhancement_preset:"general",enhancement_tier:"standard",fidelity:"high",bit_depth:8};
 const requestHash=createHash("sha256").update(JSON.stringify({version:"studio-video-edit-fal-v1",...p,model,settings,path:expected})).digest("hex");
 return {p,expected,settings,requestHash};
}
export function prepareVideoEditAttempt(raw:unknown,sourceUrl:string,origin=isolatedOrigin){
 const {p,expected,settings,requestHash}=prepareVideoEditRequestIdentity(raw,origin),u=new URL(sourceUrl);
 if(u.origin!==origin||u.username||u.password||u.hash||u.pathname!==expected||[...u.searchParams.keys()].length!==1||!u.searchParams.get("token"))throw Error("edit_transfer_scope_invalid");
 return {p,requestHash,body:{video_url:sourceUrl,...settings}};
}
// Only the isolated worker may invoke; caller must reverify source hash and persist claim first.
export async function submitVideoEditOnce(raw:unknown,sourceUrl:string,key:string,claim:(hash:string)=>Promise<boolean>,send:Send=fetch,env=process.env){
 const origin=videoEditWorkerOrigin(env,"provider");if(!key.trim())throw Error("edit_key_missing");
 const p=prepareVideoEditAttempt(raw,sourceUrl,origin);
 if(!await claim(p.requestHash))throw Error("edit_attempt_not_claimed");
 try{
  const response=await send(endpoint+"/upscale/video",{method:"POST",redirect:"error",signal:AbortSignal.timeout(30000),headers:{Authorization:"Key "+key,"Content-Type":"application/json"},body:JSON.stringify(p.body)});
  if(!response.ok)return {state:"submission_unknown" as const,taskId:null,mayResubmit:false as const};
  const data=z.object({request_id:id}).safeParse(await response.json());
  if(!data.success)return {state:"submission_unknown" as const,taskId:null,mayResubmit:false as const};
  return {state:"submitted" as const,taskId:data.data.request_id,mayResubmit:false as const};
 }catch{return {state:"submission_unknown" as const,taskId:null,mayResubmit:false as const};}
}
export async function pollVideoEditOriginal(taskId:string,key:string,send:Send=fetch,env=process.env){
 videoEditWorkerOrigin(env,"provider");
 id.parse(taskId);if(!key.trim())throw Error("edit_key_missing");
 const options={method:"GET",redirect:"error" as const,signal:AbortSignal.timeout(20000),headers:{Authorization:"Key "+key}};
 const url=endpoint+"/requests/"+taskId;
 const response=await send(url+"/status",options);
 if(!response.ok)throw Error("EDIT_STATUS_HTTP_"+response.status);
 const parsed=z.object({request_id:id,status:z.enum(["IN_QUEUE","IN_PROGRESS","COMPLETED"]),error:z.string().nullable().optional()}).safeParse(await response.json());if(!parsed.success)throw Error("EDIT_STATUS_SCHEMA_REVIEW");const data=parsed.data;
 if(data.request_id!==taskId)throw Error("edit_task_mismatch");
 if(data.status!=="COMPLETED")return {state:"processing" as const,taskId,settlementVerified:false as const};
 if(data.error)return {state:"failed_review" as const,taskId,settlementVerified:false as const};
 const result=await send(url,options);
 // An unavailable result HTTP response is not a confirmed provider failure.
 if(result.status===422){
  const body=await result.json();
  const validation=z.object({detail:z.array(z.object({type:z.string(),loc:z.array(z.union([z.string(),z.number()]))})).min(1).max(20)}).safeParse(body);
  if(validation.success&&validation.data.detail.every(d=>["value_error","literal_error","string_type","int_type","float_type"].includes(d.type)&&d.loc[0]==="body"))return {state:"failed_review" as const,taskId,settlementVerified:false as const};
  throw Error("EDIT_RESULT_VALIDATION_REVIEW");
 }
 if(!result.ok)throw Error("EDIT_RESULT_HTTP_"+result.status);
 const candidate=z.object({video:z.object({url:z.string().url()}),duration:z.number().positive().optional()}).safeParse(await result.json());
 if(!candidate.success)throw Error("edit_result_review_required");
 // Candidate URL is not trusted for download until worker validates the output host, bytes and media.
 return {state:"completed_review" as const,taskId,candidate:candidate.data,settlementVerified:false as const};
}
