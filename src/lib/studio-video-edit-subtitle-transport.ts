import {createHash} from "node:crypto";
import {z} from "zod";
import {specialEditPayload,scribeWordsToCaptions} from "./studio-video-edit-special-provider";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const uuid=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/);
const schema=z.strictObject({owner:uuid,projectId:uuid,requestId:uuid,sha256:sha,chunkIndex:z.number().int().min(0).max(119),durationMs:z.number().int().min(1).max(600000),offsetMs:z.number().int().min(0).max(7199999),sourceSha256:sha,quoteHash:sha});
const base="https://queue.fal.run/fal-ai/elevenlabs";
const guard=(key:string,env:NodeJS.ProcessEnv)=>{if(env.VERCEL_ENV==="production"||env.SUPABASE_URL!==origin||env.STUDIO_VIDEO_EDIT_SUBTITLE_TEST_ENABLED!=="1"||!key.trim())throw Error("isolated_subtitle_provider_disabled");};
export function prepareSubtitleChunk(raw:unknown,sourceUrl:string){
 const p=schema.parse(raw);if(p.offsetMs+p.durationMs>7200000)throw Error("subtitle_scope_limit");
 const payload=specialEditPayload("subtitles",sourceUrl,p);
 const hash=createHash("sha256").update(JSON.stringify({version:"scribe-v2-chunk-v1",...p,model:payload.model,diarize:false,tag_audio_events:false})).digest("hex");
 return {chunk:p,requestHash:hash,input:payload.input};
}
export async function submitSubtitleChunkOnce(raw:unknown,sourceUrl:string,key:string,claim:(hash:string)=>Promise<boolean>,send:typeof fetch=fetch,env=process.env){
 guard(key,env);const p=prepareSubtitleChunk(raw,sourceUrl);
 if(!await claim(p.requestHash))throw Error("subtitle_chunk_not_claimed");
 try{
  const response=await send(base+"/speech-to-text/scribe-v2",{method:"POST",redirect:"error",signal:AbortSignal.timeout(30000),headers:{Authorization:"Key "+key,"Content-Type":"application/json"},body:JSON.stringify(p.input)});
  if(!response.ok)return {state:"submission_unknown" as const,taskId:null,mayResubmit:false as const};
  const parsed=z.object({request_id:uuid}).safeParse(await boundedJson(response));
  if(!parsed.success)return {state:"submission_unknown" as const,taskId:null,mayResubmit:false as const};
  return {state:"submitted" as const,taskId:parsed.data.request_id,mayResubmit:false as const};
 }catch{return {state:"submission_unknown" as const,taskId:null,mayResubmit:false as const};}
}
async function boundedJson(response:Response){
 if(!response.ok||!response.body)throw Error("subtitle_result_unavailable");
 const reader=response.body.getReader(),parts:Uint8Array[]=[];let size=0;
 try{for(;;){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>8_000_000)throw Error("subtitle_result_limit");parts.push(part.value);}}
 finally{await reader.cancel().catch(()=>{});}
 return JSON.parse(Buffer.concat(parts,size).toString("utf8")) as unknown;
}
export async function pollSubtitleChunk(raw:unknown,taskId:string,key:string,send:typeof fetch=fetch,env=process.env){
 guard(key,env);const p=schema.parse(raw);uuid.parse(taskId);
 if(p.offsetMs+p.durationMs>7200000)throw Error("subtitle_scope_limit");
 const url=base+"/requests/"+taskId,options={method:"GET",redirect:"error" as const,signal:AbortSignal.timeout(20000),headers:{Authorization:"Key "+key}};
 const state=z.object({request_id:uuid,status:z.enum(["IN_QUEUE","IN_PROGRESS","COMPLETED"]),error:z.string().nullable().optional()}).parse(await boundedJson(await send(url+"/status",options)));
 if(state.request_id!==taskId)throw Error("subtitle_task_mismatch");
 if(state.status!=="COMPLETED")return {state:"processing" as const,taskId,settlementReady:false as const};
 if(state.error)return {state:"failed_review" as const,taskId,settlementReady:false as const};
 const rawResult=await boundedJson(await send(url,options));
 const transcript=z.object({text:z.string().max(200000),language_code:z.string().min(1).max(16),language_probability:z.number().min(0).max(1),words:z.array(z.unknown()).max(20000)}).parse(rawResult);
 const cues=scribeWordsToCaptions(transcript,p.durationMs/1000,p.offsetMs/1000);
 return {state:"completed_review" as const,taskId,cues,language:transcript.language_code,languageProbability:transcript.language_probability,resultHash:createHash("sha256").update(JSON.stringify(transcript)).digest("hex"),settlementReady:false as const};
}
