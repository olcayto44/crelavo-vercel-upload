// Isolated provider transport. Never enable production, infer billing or debit credits.
import {createHash} from "node:crypto";
import {z} from "zod";
import {reviewedSpecialEditPayload,scribeWordsToCaptions} from "./studio-video-edit-special-provider.ts";
const models={enhance:"topaz/upscale/video/precision",background:"bria/video/background-removal/v3",object:"fal-ai/void-video-inpainting",subtitles:"fal-ai/elevenlabs/speech-to-text/scribe-v2"} as const;
type Operation=keyof typeof models;
type Scope={owner:string;projectId:string;requestId:string;sha256:string;chunkIndex?:number};
const uuid=z.string().uuid(),hex=z.string().regex(/^[a-f0-9]{64}$/);
const base="https://queue.fal.run/";
function guard(env:Record<string,string|undefined>){
 if(env.VERCEL_ENV==="production"||env.SUPABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||env.STUDIO_SPECIAL_EDIT_ISOLATED_PROVIDER_ENABLED!=="1")throw Error("SPECIAL_EDIT_PROVIDER_DISABLED");
}
function modelFor(operation:Operation){if(!Object.hasOwn(models,operation))throw Error("SPECIAL_EDIT_OPERATION_INVALID");return models[operation];}
function root(operation:Operation,taskId:string){return base+modelFor(operation).split("/").slice(0,2).join("/")+"/requests/"+uuid.parse(taskId);}
async function readJson(r:Response,max:number){
 if(!r.body)throw Error("SPECIAL_EDIT_EMPTY_RESPONSE");
 const reader=r.body.getReader(),parts:Uint8Array[]=[];let size=0;
 try{for(;;){const x=await reader.read();if(x.done)break;size+=x.value.byteLength;if(size>max)throw Error("SPECIAL_EDIT_RESPONSE_LIMIT");parts.push(x.value);}}finally{await reader.cancel().catch(()=>{});}
 return JSON.parse(Buffer.concat(parts).toString("utf8")) as unknown;
}
export function prepareSpecialEditAttempt(operation:Operation,sourceUrl:string,scope:Scope,mask?:string,replacement?:string){
 const model=modelFor(operation),candidate=reviewedSpecialEditPayload(operation,sourceUrl,scope,mask,replacement);
 if(candidate.model!==model)throw Error("SPECIAL_EDIT_MODEL_MISMATCH");
 const {origin,pathname}=new URL(sourceUrl);
 const canonical={...candidate.input,...(operation==="subtitles"?{audio_url:origin+pathname}:{video_url:origin+pathname})};
 const requestHash=createHash("sha256").update(JSON.stringify({version:"special-edit-attempt-v1",model,operation,scope:{owner:scope.owner,projectId:scope.projectId,requestId:scope.requestId,sha256:scope.sha256,chunkIndex:scope.chunkIndex??null},input:canonical})).digest("hex");
 return {model,input:candidate.input,requestHash};
}
type Claim=(hash:string)=>Promise<boolean>;
export async function submitSpecialEditOnce(operation:Operation,sourceUrl:string,scope:Scope,key:string,expectedHash:string,claim:Claim,mask?:string,replacement?:string,send:typeof fetch=fetch,env=process.env){
 guard(env);if(!key.trim())throw Error("SPECIAL_EDIT_KEY_MISSING");
 const p=prepareSpecialEditAttempt(operation,sourceUrl,scope,mask,replacement);
 if(hex.parse(expectedHash)!==p.requestHash||!await claim(p.requestHash))throw Error("SPECIAL_EDIT_ATTEMPT_NOT_CLAIMED");
 try{
  const r=await send(base+p.model,{method:"POST",redirect:"error",signal:AbortSignal.timeout(30000),headers:{Authorization:"Key "+key,"Content-Type":"application/json"},body:JSON.stringify(p.input)});
  if(!r.ok)return {state:"submission_unknown" as const,taskId:null,mayResubmit:false as const};
  const data=z.object({request_id:uuid,status_url:z.string().url(),response_url:z.string().url()}).parse(await readJson(r,32768));
  const expected=root(operation,data.request_id);
  if(data.status_url!==expected+"/status"||data.response_url!==expected)throw Error("SPECIAL_EDIT_QUEUE_SCOPE");
  return {state:"submitted" as const,taskId:data.request_id,mayResubmit:false as const};
 }catch{return {state:"submission_unknown" as const,taskId:null,mayResubmit:false as const};}
}
export async function pollSpecialEditOriginal(operation:Operation,taskId:string,key:string,durationSeconds:number,send:typeof fetch=fetch,env=process.env){
 guard(env);if(!key.trim())throw Error("SPECIAL_EDIT_KEY_MISSING");
 const url=root(operation,taskId),options={method:"GET",redirect:"error" as const,signal:AbortSignal.timeout(20000),headers:{Authorization:"Key "+key}};
 const r=await send(url+"/status",options);
 if(!r.ok)throw Error("SPECIAL_EDIT_STATUS_REVIEW");
 const status=z.object({request_id:uuid,status:z.enum(["IN_QUEUE","IN_PROGRESS","COMPLETED"]),error:z.string().nullable().optional(),response_url:z.string().url().nullable().optional()}).parse(await readJson(r,32768));
 if(status.request_id!==taskId||status.response_url&&status.response_url!==url)throw Error("SPECIAL_EDIT_TASK_MISMATCH");
 if(status.status!=="COMPLETED")return {state:"processing" as const,taskId,settlementReady:false as const};
 if(status.error)return {state:"failed_review" as const,taskId,settlementReady:false as const};
 const result=await send(url,options);
 if(!result.ok)throw Error("SPECIAL_EDIT_RESULT_REVIEW");
 const data=await readJson(result,2000000);
 if(operation==="subtitles")return {state:"completed_review" as const,taskId,cues:scribeWordsToCaptions(data,durationSeconds),settlementReady:false as const};
 const out=z.object({video:z.object({url:z.string().url(),content_type:z.string().nullable().optional(),file_size:z.number().int().positive().max(50000000).nullable().optional()}),warning:z.string().nullable().optional()}).parse(data);
 if(out.warning)throw Error("SPECIAL_EDIT_PROVIDER_WARNING");
 const mime=operation==="background"?"video/webm":"video/mp4",u=new URL(out.video.url);
 if(out.video.content_type&&out.video.content_type!==mime&&out.video.content_type!=="application/octet-stream"||u.protocol!=="https:"||u.username||u.password||u.hash||u.port||!["fal.media","v3.fal.media","v3b.fal.media","bria-datasets.s3.us-east-1.amazonaws.com","temp.bria.ai"].includes(u.hostname))throw Error("SPECIAL_EDIT_OUTPUT_SCOPE");
 if(["bria-datasets.s3.us-east-1.amazonaws.com","temp.bria.ai"].includes(u.hostname)&&operation!=="background")throw Error("SPECIAL_EDIT_OUTPUT_SCOPE");
 return {state:"completed_review" as const,taskId,candidate:{url:u.href,mime},settlementReady:false as const};
}
