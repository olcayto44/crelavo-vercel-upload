// Isolated transport contracts. Trusted server must supply reviewed approval,
// current identity and durable credit reservation. Never accept these from a client.
import {z} from "zod";
import {createHash} from "node:crypto";
const uuid=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/),id=z.string().regex(/^[A-Za-z0-9_-]{1,160}$/);
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",branch="feat/studio-live-video-settings-20261129";
const base=z.strictObject({owner:uuid,projectId:uuid,jobId:uuid,planHash:sha,quoteHash:sha,tariffVersion:z.string().regex(/^[A-Za-z0-9._-]{1,64}$/),credits:z.number().int().positive(),maximumMicroUSD:z.number().int().positive()});
const avatar=base.extend({operation:z.literal("avatar_video"),lookId:id,voiceId:id,engine:z.enum(["avatar_iii","avatar_iv","avatar_v"]),script:z.string().trim().min(1).max(240),aspect:z.enum(["16:9","9:16","1:1"]),resolution:z.enum(["720p","1080p"]),identityEvidence:sha});
const lipsync=base.extend({operation:z.literal("audio_lipsync"),videoAsset:uuid,audioAsset:uuid,videoSha:sha,audioSha:sha,videoPermissionVersion:z.number().int().positive(),audioPermissionVersion:z.number().int().positive()});
const approval=z.discriminatedUnion("operation",[avatar,lipsync]);
const reservation=base.extend({state:z.literal("reserved")});
const publicIdentity=z.strictObject({owner:uuid,projectId:uuid,lookId:id,voiceId:id,lookScope:z.literal("public"),voiceScope:z.literal("public"),supportedEngines:z.array(z.enum(["avatar_iii","avatar_iv","avatar_v"])),evidenceHash:sha,rights:z.literal("verified")});
const source=z.strictObject({owner:uuid,projectId:uuid,assetId:uuid,sha256:sha,permissionVersion:z.number().int().positive(),rights:z.literal("verified"),temporaryProviderTransferConsent:z.literal(true),kind:z.enum(["video","audio"]),path:z.string(),url:z.string().url()});
function verifiedUrl(raw:unknown,a:z.infer<typeof lipsync>,kind:"audio"|"video"){
 const s=source.parse(raw),asset=kind==="video"?a.videoAsset:a.audioAsset,hash=kind==="video"?a.videoSha:a.audioSha,version=kind==="video"?a.videoPermissionVersion:a.audioPermissionVersion;
 const expected=a.owner+"/"+a.projectId+"/"+asset+"/"+hash+(kind==="video"?".mp4":".mp3"),u=new URL(s.url);
 if(s.owner!==a.owner||s.projectId!==a.projectId||s.assetId!==asset||s.sha256!==hash||s.permissionVersion!==version||s.kind!==kind||s.path!==expected||u.origin!==origin||u.pathname!=="/storage/v1/object/sign/studio-private/"+expected||u.username||u.password||u.hash||u.searchParams.getAll("token").length!==1||!u.searchParams.get("token")||[...u.searchParams.keys()].some(k=>k!=="token"))throw Error("source_binding_mismatch");
 return u.href;
}
export function prepareHeyGenMedia(raw:unknown,reserved:unknown,reference:unknown){
 const a=approval.parse(raw),r=reservation.parse(reserved);
 for(const k of Object.keys(base.shape) as (keyof typeof base.shape)[])if(a[k]!==r[k])throw Error("reservation_mismatch");
 let endpoint:string,input:Record<string,unknown>;
 if(a.operation==="avatar_video"){
  const v=publicIdentity.parse(reference);
  if(v.owner!==a.owner||v.projectId!==a.projectId||v.lookId!==a.lookId||v.voiceId!==a.voiceId||v.evidenceHash!==a.identityEvidence||!v.supportedEngines.includes(a.engine))throw Error("identity_binding_mismatch");
  endpoint="/v3/videos";input={type:"avatar",avatar_id:a.lookId,script:a.script,voice_id:a.voiceId,engine:{type:a.engine},resolution:a.resolution,aspect_ratio:a.aspect,output_format:"mp4",title:"Crelavo "+a.jobId};
 }else{
  const sources=z.strictObject({video:source,audio:source}).parse(reference);
  endpoint="/v3/lipsyncs";input={video:{type:"url",url:verifiedUrl(sources.video,a,"video")},audio:{type:"url",url:verifiedUrl(sources.audio,a,"audio")},mode:"speed",keep_the_same_format:true,enable_dynamic_duration:false,title:"Crelavo "+a.jobId};
 }
 const requestHash=createHash("sha256").update(JSON.stringify(a)).digest("hex");
 return {operation:a.operation,requestHash,jobId:a.jobId,owner:a.owner,endpoint,input,settlementReady:false as const};
}
export async function submitHeyGenMediaOnce(raw:unknown,reserved:unknown,ref:unknown,key:string,claim:(hash:string)=>Promise<boolean>,send:typeof fetch=fetch,e:NodeJS.ProcessEnv=process.env){
 if(e.VERCEL_ENV!=="preview"||e.VERCEL_GIT_COMMIT_REF!==branch||e.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"||e.STUDIO_AGENT_TEST_DATABASE_URL!==origin||e.STUDIO_HEYGEN_MEDIA_TEST_ENABLED!=="1"||!key.trim())throw Error("isolated_heygen_disabled");
 const p=prepareHeyGenMedia(raw,reserved,ref);
 if(!await claim(p.requestHash))throw Error("durable_claim_denied");
 const unknown={state:"reconciliation_required" as const,mayRetry:false as const,settlementReady:false as const};
 try{
  const res=await send("https://api.heygen.com"+p.endpoint,{method:"POST",redirect:"error",signal:AbortSignal.timeout(20000),headers:{"X-Api-Key":key,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(p.input)});
  const rd=res.body?.getReader();if(!rd)return unknown;
  let size=0;const chunks:Uint8Array[]=[];try{for(;;){const x=await rd.read();if(x.done)break;size+=x.value.length;if(size>65536)throw Error("receipt_limit");chunks.push(x.value);}}finally{await rd.cancel().catch(()=>{});rd.releaseLock();}
  if(!res.ok)return unknown;
  const d=JSON.parse(Buffer.concat(chunks).toString("utf8"));const parsed=id.safeParse(p.operation==="avatar_video"?d?.data?.video_id:d?.data?.lipsync_id);
  if(!parsed.success)return unknown;
  return {state:"provider_accepted" as const,providerRequestId:parsed.data,requestHash:p.requestHash,mayRetry:false as const,settlementReady:false as const};
 }catch{return unknown;}
}
