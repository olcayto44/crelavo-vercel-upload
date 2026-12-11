import {createHash} from "node:crypto";
import {z} from "zod";
import {specialCustomerIdentity,specialCustomerModels,type SpecialCustomerOperation} from "./studio-special-customer-contract.ts";
import {upscaleProductionWorkerScope} from "./studio-video-edit-worker-config.ts";
const origin="https://yahegfagwxvixjnybkaw.supabase.co",base="https://queue.fal.run/",uuid=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/);
export function specialCustomerWorkerAllowed(env:Record<string,string|undefined>){return upscaleProductionWorkerScope(env)&&env.CRELAVO_SPECIAL_CUSTOMER_WORKER_ENABLED==="1";}
function guard(env:Record<string,string|undefined>){if(!specialCustomerWorkerAllowed(env))throw Error("SPECIAL_CUSTOMER_WORKER_DISABLED");}
function model(op:SpecialCustomerOperation){if(!Object.hasOwn(specialCustomerModels,op))throw Error("SPECIAL_OPERATION");return specialCustomerModels[op];}
function root(op:SpecialCustomerOperation,task:string){return base+model(op).split("/").slice(0,2).join("/")+"/requests/"+uuid.parse(task);}
async function json(response:Response,max=2000000){
 if(!response.body)throw Error("SPECIAL_RESPONSE_EMPTY");
 const rd=response.body.getReader(),parts:Uint8Array[]=[];let size=0;
 try{for(;;){const x=await rd.read();if(x.done)break;size+=x.value.length;if(size>max)throw Error("SPECIAL_RESPONSE_SIZE");parts.push(x.value)}}finally{await rd.cancel().catch(()=>{})}
 return JSON.parse(Buffer.concat(parts).toString("utf8")) as unknown;
}
export function prepareSpecialCustomerPayload(raw:unknown,signedUrl:string,audioSha?:string,maskUrl?:string){
 const {r,model,requestHash}=specialCustomerIdentity(raw),u=new URL(signedUrl),audio=r.operation==="subtitles";
 const path="/storage/v1/object/sign/"+(audio?"studio-video-edit-audio":"studio-video-edit-transfer")+"/"+r.owner+"/"+r.project+"/"+r.id+"/"+(audio?"0-"+sha.parse(audioSha)+".wav":r.sourceSha+".mp4");
 if(u.origin!==origin||u.username||u.password||u.hash||u.pathname!==path||[...u.searchParams.keys()].length!==1||!u.searchParams.get("token"))throw Error("SPECIAL_TRANSFER_SCOPE");
 let checkedMask:string|undefined;
 if(r.operation==="object"){const m=new URL(maskUrl??"");const h=sha.parse(r.prompt?.split(":")[2]);const path="/storage/v1/object/sign/studio-video-edit-transfer/"+r.owner+"/"+r.project+"/"+r.id+"/mask-"+h+".mp4";if(m.origin!==origin||m.username||m.password||m.hash||m.pathname!==path||[...m.searchParams.keys()].length!==1||!m.searchParams.get("token"))throw Error("SPECIAL_MASK_SCOPE");checkedMask=m.href;}
 const input=r.operation==="enhance"?{video_url:signedUrl,model:"Proteus",upscale_factor:1,H264_output:true,enable_safety_checker:true}:r.operation==="background"?{video_url:signedUrl,background_color:"Transparent",output_container_and_codec:"webm_vp9",preserve_audio:true,auto_zoom:false}:r.operation==="object"?{video_url:signedUrl,mask_video_url:checkedMask,output_container_and_codec:"mp4_h264",auto_trim:false,preserve_audio:true}:{audio_url:signedUrl,tag_audio_events:false,diarize:false};
 return {operation:r.operation,model,requestHash,input};
}
export async function checkSpecialCustomerRate(op:SpecialCustomerOperation,unitCost:number,key:string,send:typeof fetch=fetch,env=process.env){
 guard(env);if(!key.trim())throw Error("SPECIAL_RATE_KEY");
 const u=new URL("https://api.fal.ai/v1/models/pricing");u.searchParams.set("endpoint_id",model(op));
 const r=await send(u,{redirect:"error",signal:AbortSignal.timeout(20000),headers:{Authorization:"Key "+key}});
 if(!r.ok)throw Error("SPECIAL_RATE_UNAVAILABLE");
 const d=z.object({prices:z.array(z.object({endpoint_id:z.string(),currency:z.literal("USD"),unit:z.string(),unit_price:z.union([z.number(),z.string().regex(/^\d+(?:\.\d{1,9})?$/)])})).length(1),has_more:z.boolean().optional()}).parse(await json(r,32768)),p=d.prices[0],rate=Math.ceil(Number(p.unit_price)*1000000);
 // 720p/30 fps/<=5s Topaz lane: ten 0.01 USD units; Scribe one rounded minute.
 // The actual receipt is still required before settlement.
 const limit=op==="enhance"?10:1,expectedUnit=op==="enhance"?"units":op==="subtitles"?"minutes":"seconds";
 if(d.has_more||p.endpoint_id!==model(op)||p.unit!==expectedUnit||!Number.isSafeInteger(rate)||rate<=0||rate*limit>unitCost)throw Error("SPECIAL_RATE_CHANGED");
 return {rate,unit:p.unit};
}
// Pricing may be available to the inference credential but not the billing-events
// credential. Only retry a read-only unavailable endpoint, never an invalid rate.
export async function checkSpecialCustomerAccountRate(op:SpecialCustomerOperation,unitCost:number,inferenceKey:string,billingKey:string,send:typeof fetch=fetch,env=process.env){
 try{return await checkSpecialCustomerRate(op,unitCost,inferenceKey,send,env);}
 catch(err){
  if(!(err instanceof Error)||err.message!=="SPECIAL_RATE_UNAVAILABLE"||!billingKey.trim()||billingKey===inferenceKey)throw err;
  return checkSpecialCustomerRate(op,unitCost,billingKey,send,env);
 }
}
export async function submitSpecialCustomerOnce(raw:unknown,signed:string,audioSha:string|undefined,key:string,expectedHash:string,claim:(hash:string)=>Promise<boolean>,send:typeof fetch=fetch,env=process.env,maskUrl?:string){
 guard(env);if(!key.trim())throw Error("SPECIAL_PROVIDER_KEY");
 const p=prepareSpecialCustomerPayload(raw,signed,audioSha,maskUrl);
 if(sha.parse(expectedHash)!==p.requestHash||!await claim(p.requestHash))throw Error("SPECIAL_CLAIM_REQUIRED");
 try{
  const response=await send(base+p.model,{method:"POST",redirect:"error",signal:AbortSignal.timeout(30000),headers:{Authorization:"Key "+key,"Content-Type":"application/json"},body:JSON.stringify(p.input)});
  if(!response.ok)return {state:"submission_unknown" as const,taskId:null};
  const d=z.object({request_id:uuid,status_url:z.string().url(),response_url:z.string().url()}).parse(await json(response,32768)),url=root(p.operation,d.request_id);
  if(d.status_url!==url+"/status"||d.response_url!==url)throw Error("SPECIAL_QUEUE_SCOPE");
  return {state:"submitted" as const,taskId:d.request_id};
 }catch{return {state:"submission_unknown" as const,taskId:null}}
}
export async function pollSpecialCustomerOriginal(op:SpecialCustomerOperation,taskId:string,key:string,send:typeof fetch=fetch,env=process.env){
 guard(env);if(!key.trim())throw Error("SPECIAL_PROVIDER_KEY");
 const url=root(op,taskId),opts={method:"GET",redirect:"error" as const,signal:AbortSignal.timeout(20000),headers:{Authorization:"Key "+key}};
 const r=await send(url+"/status",opts);if(!r.ok)throw Error("SPECIAL_STATUS_UNAVAILABLE");
 const d=z.object({request_id:uuid,status:z.enum(["IN_QUEUE","IN_PROGRESS","COMPLETED"]),error:z.string().nullable().optional(),response_url:z.string().url().nullable().optional()}).parse(await json(r,32768));
 if(d.request_id!==taskId||d.response_url&&d.response_url!==url)throw Error("SPECIAL_ORIGINAL_TASK");
 if(d.status!=="COMPLETED")return {state:"processing" as const};
 if(d.error)return {state:"failed_review" as const};
 const response=await send(url,opts);if(!response.ok)throw Error("SPECIAL_RESULT_UNAVAILABLE");
 const data=await json(response);
 if(op==="subtitles")return {state:"completed_review" as const,transcript:data};
 const v=z.object({video:z.object({url:z.string().url(),content_type:z.string().nullable().optional(),file_size:z.number().int().positive().max(50000000).nullable().optional()}),warning:z.string().nullable().optional()}).parse(data),u=new URL(v.video.url),mime=op==="background"?"video/webm":"video/mp4";
 const falHost=["fal.media","v3.fal.media","v3b.fal.media"].includes(u.hostname)&&u.pathname.startsWith("/files/"),briaHost=["temp.bria.ai","bria-datasets.s3.us-east-1.amazonaws.com"].includes(u.hostname)&&["background","object"].includes(op);
 if(v.warning||v.video.content_type&&v.video.content_type!==mime&&v.video.content_type!=="application/octet-stream"||u.protocol!=="https:"||u.username||u.password||u.port||u.hash||!falHost&&!briaHost)throw Error("SPECIAL_OUTPUT_SCOPE");
 return {state:"completed_review" as const,candidate:{url:u.href,mime}};
}
export async function readSpecialCustomerReceipt(op:SpecialCustomerOperation,task:string,created:string,key:string,send:typeof fetch=fetch,env=process.env){
 guard(env);uuid.parse(task);const start=Date.parse(created);if(!key.trim()||!Number.isFinite(start)||start>Date.now()+60000||Date.now()-start>7*86400000)throw Error("SPECIAL_BILLING_SCOPE");
 const u=new URL("https://api.fal.ai/v1/models/billing-events");u.searchParams.set("request_id",task);u.searchParams.set("endpoint_id",model(op));u.searchParams.set("start",new Date(start-300000).toISOString());u.searchParams.set("end",new Date().toISOString());u.searchParams.set("limit","100");
 const r=await send(u,{redirect:"error",signal:AbortSignal.timeout(20000),headers:{Authorization:"Key "+key}});if(!r.ok)throw Error("SPECIAL_BILLING_UNAVAILABLE");
 const d=z.object({billing_events:z.array(z.object({request_id:z.string(),endpoint_id:z.string(),timestamp:z.string(),cost_total:z.number().nonnegative(),cost_estimate_nano_usd:z.number().int().nonnegative(),quantity:z.number().nonnegative().nullable(),unit:z.string().nullable()})).max(100),has_more:z.boolean(),next_cursor:z.string().nullable()}).parse(await json(r,100000));
 if(d.has_more||d.next_cursor||d.billing_events.length>1)throw Error("SPECIAL_BILLING_REVIEW");
 if(!d.billing_events.length)return {state:"pending" as const};
 const x=d.billing_events[0],when=Date.parse(x.timestamp);
 if(x.request_id!==task||x.endpoint_id!==model(op)||!Number.isFinite(when)||when<start-300000||when>Date.now()+60000||!Number.isSafeInteger(x.cost_estimate_nano_usd)||Math.abs(x.cost_total*1e9-x.cost_estimate_nano_usd)>1)throw Error("SPECIAL_BILLING_MISMATCH");
 return {state:"receipt" as const,taskId:task,actualMicroUSD:Math.ceil(x.cost_estimate_nano_usd/1000),evidence:"fal-billing-event:"+createHash("sha256").update(JSON.stringify(x)).digest("hex")};
}
