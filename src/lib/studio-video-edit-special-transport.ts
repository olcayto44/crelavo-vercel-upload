import {createHash} from "node:crypto";
import {z} from "zod";
import {specialEditPayload} from "./studio-video-edit-special-provider";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const id=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/);
const input=z.strictObject({owner:id,projectId:id,requestId:id,sha256:sha,quoteHash:sha,durationMs:z.number().int().min(1).max(29999),width:z.number().int().min(1).max(3840),height:z.number().int().min(1).max(3840),operation:z.enum(["background","object"]),mask:z.string().trim().min(1).max(500).optional(),replacement:z.string().trim().min(1).max(500).optional()});
const base={background:"https://queue.fal.run/bria/video",object:"https://queue.fal.run/fal-ai/void-video-inpainting"};
const guard=(key:string,env:NodeJS.ProcessEnv)=>{if(env.VERCEL_ENV==="production"||env.SUPABASE_URL!==origin||env.STUDIO_SPECIAL_EDIT_PROVIDER_TEST_ENABLED!=="1"||!key.trim())throw Error("special_edit_dispatch_disabled");};
export function prepareSpecialEdit(raw:unknown,url:string){
 const p=input.parse(raw);
 if(p.operation==="background"&&(p.mask||p.replacement))throw Error("unexpected_object_prompt");
 if(p.width*p.height>8294400)throw Error("special_edit_geometry");
 const payload=specialEditPayload(p.operation,url,p,p.mask,p.replacement);
 const settings=Object.fromEntries(Object.entries(payload.input).filter(([k])=>k!=="video_url"));
 const requestHash=createHash("sha256").update(JSON.stringify({version:"special-edit-v1",...p,model:payload.model,settings})).digest("hex");
 return {p,payload,requestHash};
}
async function bounded(response:Response){
 if(!response.ok||!response.body)throw Error("special_edit_response_unavailable");
 const reader=response.body.getReader();const parts:Uint8Array[]=[];let n=0;
 try{for(;;){const part=await reader.read();if(part.done)break;n+=part.value.length;if(n>1048576)throw Error("special_edit_response_limit");parts.push(part.value);}}
 finally{await reader.cancel().catch(()=>{});}
 return JSON.parse(Buffer.concat(parts,n).toString("utf8")) as unknown;
}
export async function submitSpecialEditOnce(raw:unknown,url:string,key:string,claim:(hash:string)=>Promise<boolean>,send:typeof fetch=fetch,env=process.env){
 guard(key,env);
 const plan=prepareSpecialEdit(raw,url);
 if(!await claim(plan.requestHash))throw Error("special_edit_claim_denied");
 try{
  const r=await send("https://queue.fal.run/"+plan.payload.model,{method:"POST",redirect:"error",signal:AbortSignal.timeout(30000),headers:{Authorization:"Key "+key,"Content-Type":"application/json"},body:JSON.stringify(plan.payload.input)});
  const task=z.object({request_id:id}).parse(await bounded(r));
  return {state:"submitted" as const,taskId:task.request_id,mayResubmit:false as const};
 }catch{return {state:"submission_unknown" as const,taskId:null,mayResubmit:false as const};}
}
export async function pollSpecialEdit(operation:"background"|"object",taskId:string,key:string,send:typeof fetch=fetch,env=process.env){
 guard(key,env);id.parse(taskId);
 if(!Object.hasOwn(base,operation))throw Error("unsupported_special_edit");
 const url=base[operation]+"/requests/"+taskId;
 const opts={method:"GET",redirect:"error" as const,signal:AbortSignal.timeout(20000),headers:{Authorization:"Key "+key}};
 const s=z.object({request_id:id,status:z.enum(["IN_QUEUE","IN_PROGRESS","COMPLETED"]),error:z.string().nullable().optional()}).parse(await bounded(await send(url+"/status",opts)));
 if(s.request_id!==taskId)throw Error("special_edit_task_mismatch");
 if(s.status!=="COMPLETED")return {state:"processing" as const,taskId,settlementReady:false as const};
 if(s.error)return {state:"failed_review" as const,taskId,settlementReady:false as const};
 const result=z.object({video:z.object({url:z.string().url()})}).parse(await bounded(await send(url,opts)));
 const candidate=new URL(result.video.url);
 if(candidate.protocol!=="https:"||!["fal.media","v3.fal.media","v3b.fal.media"].includes(candidate.hostname)||candidate.username||candidate.password||candidate.port||candidate.hash||!candidate.pathname.startsWith("/files/"))throw Error("special_edit_output_origin_review");
 return {state:"completed_review" as const,taskId,candidate:result.video.url,expectedMime:operation==="background"?"video/webm":"video/mp4",settlementReady:false as const};
}
