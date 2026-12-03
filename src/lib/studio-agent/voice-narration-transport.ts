// Trusted worker contract. Never accept a provider voice ID from a browser or assistant.
import {createHash} from "node:crypto";
import {z} from "zod";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const uuid=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/),voiceId=z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const planSchema=z.strictObject({owner:uuid,jobId:uuid,projectId:uuid,category:z.enum(["voice_clone","avatar","talking_video","lip_sync","music_video","video","animation","cinematic_video","campaign","studio","localization","cultural_localization"]),script:z.string().trim().min(1).max(2400),voiceAlias:z.string().regex(/^[a-z0-9_-]{1,80}$/),approvalHash:sha});
const approvedSchema=z.strictObject({owner:uuid,alias:z.string(),providerVoiceId:voiceId,model:z.literal("eleven_multilingual_v2"),rights:z.literal("verified"),permissionVersion:z.number().int().positive(),evidenceHash:sha});
export function prepareStudioNarration(raw:unknown,approved:unknown){
 const p=planSchema.parse(raw),v=approvedSchema.parse(approved);
 if(p.owner!==v.owner||p.voiceAlias!==v.alias||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(p.script))throw Error("voice_authority_mismatch");
 const input={text:p.script,model_id:v.model};
 const requestHash=createHash("sha256").update(JSON.stringify({version:"studio-narration-v1",...p,voice:v,input})).digest("hex");
 return {requestHash,owner:p.owner,jobId:p.jobId,characters:[...p.script].length,url:"https://api.elevenlabs.io/v1/text-to-speech/"+v.providerVoiceId+"?output_format=mp3_44100_128",input,settlementReady:false as const};
}
export async function submitStudioNarrationOnce(raw:unknown,approved:unknown,key:string,claim:(hash:string)=>Promise<boolean>,send:typeof fetch=fetch,env:NodeJS.ProcessEnv=process.env){
 if(env.VERCEL_ENV==="production"||env.SUPABASE_URL!==origin||env.STUDIO_NARRATION_TEST_ENABLED!=="1"||!key.trim())throw Error("isolated_narration_disabled");
 const p=prepareStudioNarration(raw,approved);
 if(!await claim(p.requestHash))throw Error("narration_claim_denied");
 try{
  const res=await send(p.url,{method:"POST",redirect:"error",signal:AbortSignal.timeout(60000),headers:{"xi-api-key":key,"Content-Type":"application/json",Accept:"audio/mpeg"},body:JSON.stringify(p.input)});
  if(!res.ok||res.headers.get("content-type")?.split(";")[0].trim()!=="audio/mpeg"||!res.body)throw Error("narration_result_unverified");
  const reader=res.body.getReader(),parts:Uint8Array[]=[];let size=0;
  try{for(;;){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;if(size>15000000)throw Error("narration_size_limit");parts.push(chunk.value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  const bytes=Buffer.concat(parts,size);
  if(bytes.length<128||!(bytes.toString("ascii",0,3)==="ID3"||(bytes[0]===255&&(bytes[1]&224)===224)))throw Error("narration_container_unverified");
  return {state:"audio_review" as const,requestHash:p.requestHash,bytes,sha256:createHash("sha256").update(bytes).digest("hex"),mime:"audio/mpeg",providerRequestId:res.headers.get("request-id")?.slice(0,200)||null,mayResubmit:false as const,settlementReady:false as const};
 }catch{return {state:"submission_unknown" as const,requestHash:p.requestHash,mayResubmit:false as const,settlementReady:false as const};}
}
