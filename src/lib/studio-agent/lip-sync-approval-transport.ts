import {z} from "zod";
import {createHash} from "node:crypto";
const uuid=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/);
const approved=z.strictObject({owner:uuid,projectId:uuid,jobId:uuid,category:z.literal("lip_sync"),operation:z.literal("video_translate"),provider:z.literal("heygen"),planHash:sha,quoteHash:sha,tariffVersion:z.string().regex(/^[A-Za-z0-9._-]{1,64}$/),credits:z.number().int().positive(),maximumMicroUSD:z.number().int().positive(),sourceAssetId:uuid,sourceSha256:sha,permissionVersion:z.number().int().positive(),inputLanguage:z.enum(["Turkish","English","German","French","Spanish","Arabic"]),outputLanguage:z.enum(["Turkish","English","German","French","Spanish","Arabic"])});
const source=z.strictObject({owner:uuid,projectId:uuid,assetId:uuid,sha256:sha,permissionVersion:z.number().int().positive(),rights:z.literal("verified"),temporaryProviderTransferConsent:z.literal(true),url:z.string().url()});
const reservation=z.strictObject({owner:uuid,jobId:uuid,projectId:uuid,planHash:sha,quoteHash:sha,credits:z.number().int().positive(),tariffVersion:z.string(),maximumMicroUSD:z.number().int().positive(),state:z.literal("reserved")});
export function prepareLipSyncTranslation(raw:unknown,verifiedSource:unknown,reserved:unknown){
 const a=approved.parse(raw),s=source.parse(verifiedSource),r=reservation.parse(reserved);
 if(a.inputLanguage===a.outputLanguage||a.owner!==s.owner||a.projectId!==s.projectId||a.sourceAssetId!==s.assetId||a.sourceSha256!==s.sha256||a.permissionVersion!==s.permissionVersion||a.owner!==r.owner||a.jobId!==r.jobId||a.projectId!==r.projectId||a.planHash!==r.planHash||a.quoteHash!==r.quoteHash||a.credits!==r.credits||a.tariffVersion!==r.tariffVersion||a.maximumMicroUSD!==r.maximumMicroUSD)throw Error("lip_sync_binding_mismatch");
 const url=new URL(s.url);if(url.origin!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||!url.pathname.startsWith("/storage/v1/object/sign/studio-private/"+a.owner+"/")||url.username||url.password||url.hash||url.searchParams.getAll("token").length!==1||!url.searchParams.get("token")||[...url.searchParams.keys()].some(k=>k!=="token"))throw Error("lip_sync_source_scope");
 const digest=createHash("sha256").update(JSON.stringify(a)).digest("hex");
 return {requestHash:digest,jobId:a.jobId,owner:a.owner,input:{video:{type:"url",url:url.href},output_languages:[a.outputLanguage],input_language:a.inputLanguage,title:"Crelavo translate "+a.jobId,mode:"speed",translate_audio_only:false,keep_the_same_format:true},dispatchEnabled:false as const,settlementReady:false as const};
}
// Candidate transport only. The claim must be a durable atomic server-side operation.
// No HTTP route or production caller is connected until real cost and rights review.
export async function submitIsolatedLipSyncOnce(raw:unknown,s:unknown,r:unknown,key:string,claim:(hash:string)=>Promise<boolean>,send:typeof fetch=fetch,e:NodeJS.ProcessEnv=process.env){
 if(e.VERCEL_ENV!=="preview"||e.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"||e.STUDIO_AGENT_TEST_DATABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||e.STUDIO_LIP_SYNC_TEST_ENABLED!=="1"||!key.trim())throw Error("lip_sync_disabled");
 const p=prepareLipSyncTranslation(raw,s,r);if(!await claim(p.requestHash))throw Error("lip_sync_claim_denied");
 try{
  const res=await send("https://api.heygen.com/v3/video-translations",{method:"POST",redirect:"error",signal:AbortSignal.timeout(20000),headers:{"X-Api-Key":key,"Content-Type":"application/json","Idempotency-Key":p.requestHash},body:JSON.stringify(p.input)});
  const rd=res.body?.getReader();if(!rd)return {state:"reconciliation_required",mayRetry:false,settlementReady:false};
  let size=0;const chunks:Uint8Array[]=[];try{for(;;){const x=await rd.read();if(x.done)break;size+=x.value.length;if(size>65536)throw Error("receipt_size");chunks.push(x.value);}}finally{await rd.cancel().catch(()=>{});rd.releaseLock();}
  if(!res.ok)return {state:"reconciliation_required",mayRetry:false,settlementReady:false};
  const data=JSON.parse(Buffer.concat(chunks).toString("utf8")),ids=data?.data?.video_translation_ids;
  if(!Array.isArray(ids)||ids.length!==1||typeof ids[0]!=="string"||!/^[A-Za-z0-9_-]{8,160}$/.test(ids[0]))return {state:"reconciliation_required",mayRetry:false,settlementReady:false};
  return {state:"provider_accepted",providerRequestId:ids[0],mayRetry:false,settlementReady:false};
 }catch{return {state:"reconciliation_required",mayRetry:false,settlementReady:false};}
}
