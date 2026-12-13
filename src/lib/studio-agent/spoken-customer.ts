import "server-only";
import {createHash} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import ffmpeg from "ffmpeg-static";
import sharp from "sharp";
import {z} from "zod";
import {supabaseAdmin} from "@/lib/supabase";
import {normalizeMagiAudio} from "./magi-audio-reference";
const origin="https://yahegfagwxvixjnybkaw.supabase.co",bucket="studio-final-private";
export const spokenConfigs={"speech":{"kind":"speech","credits":100,"cap":50000,"daily":100000,"model":"fal-ai/elevenlabs/tts/turbo-v2.5","mime":"audio/mpeg","ext":"mp3","max":12582912},"voiceclone":{"kind":"voiceclone","credits":350,"cap":30000,"daily":60000,"model":"heygen/heygen-voice","mime":"audio/wav","ext":"wav","max":12582912},"avatar":{"kind":"avatar","credits":650,"cap":500000,"daily":1000000,"model":"heygen/avatar-6/turbo/image-to-video","mime":"video/mp4","ext":"mp4","max":25165824}} as const;
export type SpokenKind=keyof typeof spokenConfigs;
const uuid=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/),hash=(b:Buffer|string)=>createHash("sha256").update(b).digest("hex");
const script=z.string().trim().min(5).max(1000),lang=z.enum(["tr","en","de","fr","es","ar"]),reference=z.strictObject({id:uuid,sha:sha});
export const spokenBrief=z.discriminatedUnion("kind",[
 z.strictObject({kind:z.literal("speech"),text:script,language:lang,voice:z.enum(["Rachel","Aria","Roger","Sarah","George","Daniel"])}),
 z.strictObject({kind:z.literal("voiceclone"),text:script,language:lang,audioId:uuid,consent:z.literal(true)}),
 z.strictObject({kind:z.literal("avatar"),imageId:uuid,audioId:uuid,motion:z.string().trim().max(300),consent:z.literal(true)})
]);
const boundBrief=z.strictObject({brief:spokenBrief,audio:reference.optional(),image:reference.optional()});
export type SpokenBrief=z.infer<typeof spokenBrief>;
type Bound=z.infer<typeof boundBrief>;
type DB=ReturnType<typeof supabaseAdmin>;
export const spokenScope=(env=process.env)=>env.VERCEL_ENV==="production"&&env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")===origin&&env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true";
const envKey=(kind:SpokenKind)=>"CRELAVO_"+kind.toUpperCase()+"_CUSTOMER_ENABLED";
const acceptanceEnv=(kind:SpokenKind)=>"CRELAVO_"+kind.toUpperCase()+"_ACCEPTANCE_REQUEST_ID";
const acceptanceKey=(kind:SpokenKind)=>"studio_"+kind+"_provider_acceptance_v1";
const table=(kind:SpokenKind)=>"studio_"+kind+"_customer_jobs";
export function spokenAdmission(kind:SpokenKind,env=process.env){return spokenScope(env)&&env[envKey(kind)]==="1"&&!!(env.FAL_API_KEY||env.FAL_KEY)?.trim()&&!!env.FAL_BILLING_KEY?.trim()&&!!ffmpeg&&(env.CRON_SECRET?.trim().length??0)>=24}
export function spokenHash(owner:string,raw:string,kind:SpokenKind){return hash(JSON.stringify({version:"spoken-customer-v1",owner,raw,config:spokenConfigs[kind]}))}
export function parseSpokenBound(raw:string,kind:SpokenKind){const p=boundBrief.parse(JSON.parse(raw));if(raw!==JSON.stringify(p)||raw.length>3500||p.brief.kind!==kind)throw Error("spoken_brief_scope");if(p.brief.kind==="speech"&&(p.audio||p.image)||p.brief.kind==="voiceclone"&&(!p.audio||p.audio.id!==p.brief.audioId||p.image)||p.brief.kind==="avatar"&&(!p.audio||!p.image||p.audio.id!==p.brief.audioId||p.image.id!==p.brief.imageId))throw Error("spoken_reference_scope");return p}
async function ownedRef(db:DB,owner:string,id:string,type:"image"|"audio",avatar=false){
 uuid.parse(owner);uuid.parse(id);
 const r=await db.from("studio_assets").select("id,project_id,bucket_id,object_path,content_type,byte_size,metadata").eq("id",id).eq("user_id",owner).eq("kind","reference").eq("bucket_id","studio-private").maybeSingle(),a=r.data;
 if(r.error||!a||a.metadata?.permission!==true||a.metadata?.referenceKind!==(type==="image"?"character":"voice")||!uuid.safeParse(a.project_id).success)throw Error("spoken_reference_permission");
 const mime=String(a.content_type),n=Number(a.byte_size),path=String(a.object_path),folder=owner+"/"+a.project_id+"/",name=path.slice(folder.length);
 if(!(type==="audio"?["audio/mpeg","audio/wav"]:["image/png","image/jpeg","image/webp"]).includes(mime)||!Number.isSafeInteger(n)||n<1||n>4*1024*1024||!path.startsWith(folder)||! /^[a-f0-9-]{36}\.(mp3|wav|png|jpg|webp)$/i.test(name))throw Error("spoken_reference_invalid");
 const store=db.storage.from("studio-private");
 const [p,b,l]=await Promise.all([db.from("studio_projects").select("id").eq("id",a.project_id).eq("user_id",owner).eq("category","elements").maybeSingle(),db.storage.getBucket("studio-private"),store.list(folder.slice(0,-1),{search:name,limit:2})]);
 const o=l.data?.find(v=>v.name===name);if(p.error||!p.data||b.error||b.data?.public!==false||l.error||!o||Number(o.metadata?.size)!==n||o.metadata?.mimetype!==mime)throw Error("spoken_reference_storage");
 const d=await store.download(path);if(d.error||!d.data||d.data.size!==n)throw Error("spoken_reference_storage");
 const bytes=Buffer.from(await d.data.arrayBuffer());let clean:Buffer,normalizedMime:string;
 if(type==="audio"){clean=await normalizeMagiAudio(bytes,mime);const duration=(clean.length-44)/32000;if(duration<2||duration>(avatar?8:30))throw Error("spoken_reference_duration");normalizedMime="audio/wav";}
 else{const img=sharp(bytes,{limitInputPixels:16000000,failOn:"error"}),meta=await img.metadata();if(!meta.width||!meta.height||meta.width<128||meta.height<128||meta.format!==(mime==="image/jpeg"?"jpeg":mime.slice(6))||(meta.pages??1)>1)throw Error("spoken_reference_image");clean=await img.rotate().resize({width:1024,height:1024,fit:"inside",withoutEnlargement:true}).flatten({background:"#ffffff"}).jpeg({quality:85}).toBuffer();if(clean.length>1024*1024)throw Error("spoken_reference_image");normalizedMime="image/jpeg";}
 return {ref:{id,sha:hash(bytes)},bytes:clean,mime:normalizedMime};
}
export async function bindSpokenBrief(db:DB,owner:string,brief:SpokenBrief){
 const b=spokenBrief.parse(brief);let bound:Bound={brief:b};const payload:Record<string,unknown>={enable_safety_checker:true},inputs:Array<{role:"audio"|"image",ref:{id:string,sha:string},bytes:Buffer,mime:string}>=[];
 if(b.kind==="speech"){Object.assign(payload,{text:b.text,voice:b.voice,language_code:b.language});}
 if(b.kind==="voiceclone"){const a=await ownedRef(db,owner,b.audioId,"audio");bound.audio=a.ref;inputs.push({role:"audio",...a});Object.assign(payload,{text:b.text,language:b.language});}
 if(b.kind==="avatar"){const [a,i]=await Promise.all([ownedRef(db,owner,b.audioId,"audio",true),ownedRef(db,owner,b.imageId,"image")]);bound.audio=a.ref;bound.image=i.ref;inputs.push({role:"audio",...a},{role:"image",...i});Object.assign(payload,{resolution:"1080p",motion_prompt:b.motion||undefined});}
 const raw=JSON.stringify(bound);parseSpokenBound(raw,b.kind);return {raw,payload,inputs};
}

// Fal's reference fields require fetchable HTTPS URLs. Never forward a caller URL,
// data URI, or the owner's mutable source path. Normalize and copy into a private
// service-only folder, read back exact bytes, issue a short-lived signed capability.
function transferPath(owner:string,job:string,kind:SpokenKind,role:"audio"|"image",ref:{id:string,sha:string}){uuid.parse(owner);uuid.parse(job);reference.parse(ref);return "_spoken_transfer/"+owner+"/"+job+"/"+kind+"/"+role+"-"+ref.sha+(role==="audio"?".wav":".jpg")}
async function stageSpokenRefs(db:DB,owner:string,job:string,kind:SpokenKind,bound:Awaited<ReturnType<typeof bindSpokenBrief>>){
 const payload={...bound.payload};if(!bound.inputs.length)return payload;
 const b=await db.storage.getBucket("studio-private");if(b.error||b.data?.public!==false)throw Error("spoken_transfer_bucket");const store=db.storage.from("studio-private");
 for(const a of bound.inputs){const path=transferPath(owner,job,kind,a.role,a.ref);await store.upload(path,a.bytes,{contentType:a.mime,upsert:false,cacheControl:"0"});await readback(store,path,hash(a.bytes),a.bytes.length,a.mime);
  const signed=await store.createSignedUrl(path,900);if(signed.error||!signed.data?.signedUrl)throw Error("spoken_transfer_sign");const u=new URL(signed.data.signedUrl);if(u.origin!==origin||u.pathname!=="/storage/v1/object/sign/studio-private/"+path||u.username||u.password||u.hash||u.searchParams.getAll("token").length!==1||!u.searchParams.get("token")||Array.from(u.searchParams.keys()).some(k=>k!=="token"))throw Error("spoken_transfer_scope");
  payload[kind==="voiceclone"?"reference_audio_url":a.role+"_url"]=u.href;
 }return payload;
}
async function cleanupSpokenRefs(db:DB,owner:string,job:string,kind:SpokenKind,raw:string){const b=parseSpokenBound(raw,kind),paths:string[]=[];if(b.audio)paths.push(transferPath(owner,job,kind,"audio",b.audio));if(b.image)paths.push(transferPath(owner,job,kind,"image",b.image));if(paths.length){const r=await db.storage.from("studio-private").remove(paths);if(r.error)console.warn("spoken_transfer_cleanup_review",kind);}}

export async function spokenPolicy(db:DB,kind:SpokenKind){
 const c=spokenConfigs[kind],[r,a]=await Promise.all([db.from("studio_"+kind+"_customer_policy").select("enabled,credits,cap_micro_usd,daily_micro_usd").eq("singleton",true).maybeSingle(),db.from("platform_configs").select("value").eq("key",acceptanceKey(kind)).maybeSingle()]);
 const p=a.data?.value;return !r.error&&!a.error&&r.data?.enabled===true&&r.data.credits===c.credits&&r.data.cap_micro_usd===c.cap&&r.data.daily_micro_usd===c.daily&&p?.state==="verified"&&p.model===c.model&&p.requestId===process.env[acceptanceEnv(kind)]&&Number.isSafeInteger(p.actualMicroUsd)&&p.actualMicroUsd>0&&p.actualMicroUsd<=c.cap&&sha.safeParse(p.receiptHash).success&&sha.safeParse(p.artifactSha256).success;
}
export async function spokenTransition(db:DB,kind:SpokenKind,owner:string,id:string,plan:string,action:string,extra:Record<string,unknown>={}){const r=await db.rpc("studio_"+kind+"_customer_transition",{p_user:owner,p_id:id,p_action:action,p_hash:plan,...extra});if(r.error)throw Error(r.error.message);return r.data}
async function read(url:string,options:RequestInit={},limit=250000){const r=await fetch(url,{...options,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error("spoken_http_"+r.status);const reader=r.body?.getReader();if(!reader)throw Error("spoken_body");const parts:Buffer[]=[];let size=0;try{for(;;){const v=await reader.read();if(v.done)break;size+=v.value.length;if(size>limit)throw Error("spoken_body_limit");parts.push(Buffer.from(v.value));}}finally{await reader.cancel().catch(()=>{})}return Buffer.concat(parts,size);}
const json=async(url:string,options:RequestInit)=>JSON.parse((await read(url,options)).toString("utf8"));
export function spokenRequestBase(kind:SpokenKind,id:string){uuid.parse(id);return "https://queue.fal.run/"+spokenConfigs[kind].model.split("/").slice(0,2).join("/")+"/requests/"+id}
async function receipt(kind:SpokenKind,id:string,claimed:string,key:string){
 const c=spokenConfigs[kind],start=Date.parse(claimed);uuid.parse(id);if(!Number.isFinite(start)||start>Date.now()||Date.now()-start>604800000)throw Error("spoken_billing_window");
 const u=new URL("https://api.fal.ai/v1/models/billing-events");u.searchParams.set("request_id",id);u.searchParams.set("endpoint_id",c.model);u.searchParams.set("start",new Date(start-300000).toISOString());u.searchParams.set("end",new Date().toISOString());u.searchParams.set("limit","100");
 const b=await json(u.href,{headers:{Authorization:"Key "+key}});if(b.has_more!==false||b.next_cursor!==null||!Array.isArray(b.billing_events)||b.billing_events.length>1)throw Error("spoken_receipt_review");if(!b.billing_events.length)return null;
 const v=b.billing_events[0],when=Date.parse(v.timestamp);if(v.request_id!==id||v.endpoint_id!==c.model||!Number.isFinite(when)||when<start-300000||when>Date.now()+60000||typeof v.cost_total!=="number"||!Number.isFinite(v.cost_total)||v.cost_total<0||!Number.isSafeInteger(v.cost_estimate_nano_usd)||Math.abs(v.cost_total*1e9-v.cost_estimate_nano_usd)>1)throw Error("spoken_receipt_mismatch");const cost=Math.ceil(v.cost_estimate_nano_usd/1000);if(cost>c.cap)throw Error("spoken_cost_review");return {cost,hash:hash(JSON.stringify(v))};
}
export async function verifySpokenMedia(kind:SpokenKind,bytes:Buffer){
 const c=spokenConfigs[kind];if(!ffmpeg||bytes.length<1024||bytes.length>c.max)throw Error("spoken_artifact_invalid");const dir=await mkdtemp(join(tmpdir(),"crelavo-spoken-")),path=join(dir,"source."+c.ext);
 try{await writeFile(path,bytes);const r=await promisify(execFile)(ffmpeg,["-hide_banner","-nostdin","-xerror","-protocol_whitelist","file,pipe","-f",kind==="avatar"?"mov":c.ext,"-i",path,...(kind==="avatar"?["-map","0:v:0","-map","0:a:0"]:["-map","0:a:0","-vn"]),"-sn","-dn","-f","null","-"],{timeout:30000,maxBuffer:1024*1024});const d=r.stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/),seconds=d?Number(d[1])*3600+Number(d[2])*60+Number(d[3]):0;if(!/Audio:/.test(r.stderr)||!Number.isFinite(seconds)||seconds<0.5||seconds>(kind==="avatar"?9:180))throw Error("spoken_duration");if(kind==="avatar"){const v=r.stderr.match(/Video:[^\n]*?\b(\d{3,4})x(\d{3,4})\b/);if(!v||Math.max(Number(v[1]),Number(v[2]))<1080||Math.max(Number(v[1]),Number(v[2]))>1920||seconds<2)throw Error("spoken_avatar_quality");}else if(kind==="speech"&&!/Audio: mp3/.test(r.stderr)||kind==="voiceclone"&&!/Audio: pcm_/.test(r.stderr))throw Error("spoken_audio_format");return {bytes,sha:hash(bytes),seconds};}finally{await rm(dir,{recursive:true,force:true})}
}
async function artifact(kind:SpokenKind,out:any){const c=spokenConfigs[kind],file=kind==="avatar"?out.video:out.audio;if(typeof file?.url!=="string"||(file.content_type&&![c.mime,kind==="voiceclone"?"audio/x-wav":c.mime].includes(file.content_type)))throw Error("spoken_output");const u=new URL(file.url);if(u.protocol!=="https:"||u.username||u.password||u.port||!(u.hostname==="fal.media"||u.hostname.endsWith(".fal.media")))throw Error("spoken_output_host");return verifySpokenMedia(kind,await read(u.href,{},c.max))}
async function privateStore(db:DB,kind:SpokenKind){const b=await db.storage.getBucket(bucket),c=spokenConfigs[kind];if(b.error||b.data?.public!==false||(b.data.allowed_mime_types!=null&&!b.data.allowed_mime_types.includes(c.mime)))throw Error("spoken_private_storage");return db.storage.from(bucket)}
async function readback(store:ReturnType<DB["storage"]["from"]>,path:string,expected:string,n:number,mime:string){const o=await store.download(path);if(o.error||!o.data||o.data.size!==n||o.data.type.split(";")[0]!==mime||hash(Buffer.from(await o.data.arrayBuffer()))!==expected)throw Error("spoken_readback")}
async function tick(kind:SpokenKind){
 const c=spokenConfigs[kind];if(!spokenScope())return "disabled";const db=supabaseAdmin(),q=await db.from(table(kind)).select("*").in("state",["reserved","claimed","submitted","reconcile_required"]).order("created_at").limit(1);if(q.error){if(!spokenAdmission(kind))return "disabled";throw Error("spoken_queue");}const j=q.data?.[0];if(!j)return "idle";const owner=uuid.parse(j.user_id),id=uuid.parse(j.id),plan=sha.parse(j.plan_hash);if(j.credits!==c.credits||j.cap_micro_usd!==c.cap||plan!==spokenHash(owner,j.prompt,kind))throw Error("spoken_job_scope");const call=(a:string,e:Record<string,unknown>={})=>spokenTransition(db,kind,owner,id,plan,a,e);if(j.state==="claimed"||j.state==="reconcile_required")return "review_required";const key=(process.env.FAL_API_KEY||process.env.FAL_KEY)?.trim(),billing=process.env.FAL_BILLING_KEY?.trim();
 if(j.state==="reserved"){
  if(Date.parse(j.expires_at)<=Date.now()){await call("cancel");await cleanupSpokenRefs(db,owner,id,kind,j.prompt);return "expired_refunded";}if(!spokenAdmission(kind)||!await spokenPolicy(db,kind)||!key||!billing)return "admission_disabled";
  const auth={Authorization:"Key "+key},prices=await json("https://api.fal.ai/v1/models/pricing?endpoint_id="+encodeURIComponent(c.model),{headers:auth}),p=prices.prices?.[0],unit=kind==="avatar"?"units":"1000 characters",ceiling=kind==="voiceclone"?.03:.05;
  if(prices.prices?.length!==1||prices.has_more||p.endpoint_id!==c.model||p.currency!=="USD"||p.unit!==unit||typeof p.unit_price!=="number"||p.unit_price<=0||p.unit_price>ceiling)return "price_review";
  const u=await db.auth.admin.getUserById(owner);if(u.error||!u.data.user?.email_confirmed_at){await call("cancel");await cleanupSpokenRefs(db,owner,id,kind,j.prompt);return "owner_unverified_refunded";}
  const b=parseSpokenBound(j.prompt,kind);let payload:Record<string,unknown>;try{const bound=await bindSpokenBrief(db,owner,b.brief);if(bound.raw!==j.prompt)throw Error("reference_changed");payload=await stageSpokenRefs(db,owner,id,kind,bound);await privateStore(db,kind);}catch{await call("cancel");await cleanupSpokenRefs(db,owner,id,kind,j.prompt);return "reference_refunded";}
  let claim;try{claim=await call("claim")}catch(err){const state=await db.from(table(kind)).select("state").eq("id",id).eq("user_id",owner).maybeSingle();if(!state.error&&state.data?.state==="cancelled")await cleanupSpokenRefs(db,owner,id,kind,j.prompt);throw err;}if(claim.state!=="claimed")return "not_claimed";const task=await json("https://queue.fal.run/"+c.model,{method:"POST",headers:{...auth,"Content-Type":"application/json"},body:JSON.stringify(payload)});uuid.parse(task.request_id);await call("submit",{p_task:task.request_id});return "submitted";
 }
 if(j.state!=="submitted"||!key||!billing)return "review_required";const task=uuid.parse(j.request_id),auth={Authorization:"Key "+key},base=spokenRequestBase(kind,task),state=await json(base+"/status",{headers:auth});if(["IN_QUEUE","IN_PROGRESS"].includes(state.status))return "processing";if(!["COMPLETED","FAILED"].includes(state.status))return "review_required";const bill=await receipt(kind,task,j.claimed_at,billing);if(!bill)return "billing_pending";if(state.status==="FAILED"){if(bill.cost!==0)return "charged_failure_review";await call("fail",{p_task:task,p_receipt:bill.hash,p_cost:0});await cleanupSpokenRefs(db,owner,id,kind,j.prompt);return "refunded"}if(bill.cost<=0)return "billing_review";
 const a=await artifact(kind,await json(base,{headers:auth})),path=kind+"/"+owner+"/"+id+"/"+a.sha+"."+c.ext,store=await privateStore(db,kind);await store.upload(path,a.bytes,{contentType:c.mime,upsert:false,cacheControl:"0"});await readback(store,path,a.sha,a.bytes.length,c.mime);await call("settle",{p_task:task,p_receipt:bill.hash,p_cost:bill.cost,p_sha:a.sha,p_bytes:a.bytes.length});await cleanupSpokenRefs(db,owner,id,kind,j.prompt);return "settled";
}
export async function spokenCustomerTick(){const modes:SpokenKind[]=["speech","voiceclone","avatar"],slot=Math.floor(Date.now()/120000)%modes.length;for(const kind of [...modes.slice(slot),...modes.slice(0,slot)]){const state=await tick(kind);if(!["idle","disabled"].includes(state))return state;}return "idle";}
export async function signSpokenOutput(db:DB,owner:string,kind:SpokenKind,id:string){if(!spokenScope())return null;uuid.parse(owner);uuid.parse(id);const c=spokenConfigs[kind],r=await db.from(table(kind)).select("state,credits,cap_micro_usd,actual_micro_usd,receipt_hash,artifact_sha,artifact_bytes,artifact_path,request_id").eq("id",id).eq("user_id",owner).maybeSingle(),j=r.data;if(r.error||!j||j.state!=="settled")return null;
 if(j.credits!==c.credits||j.cap_micro_usd!==c.cap||!uuid.safeParse(j.request_id).success||!Number.isSafeInteger(j.actual_micro_usd)||j.actual_micro_usd<1||j.actual_micro_usd>c.cap||!sha.safeParse(j.receipt_hash).success||!sha.safeParse(j.artifact_sha).success||!Number.isSafeInteger(j.artifact_bytes)||j.artifact_bytes<1024||j.artifact_bytes>c.max||j.artifact_path!==kind+"/"+owner+"/"+id+"/"+j.artifact_sha+"."+c.ext)throw Error("spoken_delivery");
 const store=await privateStore(db,kind);await readback(store,j.artifact_path,j.artifact_sha,j.artifact_bytes,c.mime);const s=await store.createSignedUrl(j.artifact_path,60,{download:true});if(s.error||!s.data?.signedUrl)throw Error("spoken_sign");const u=new URL(s.data.signedUrl);if(u.origin!==origin||u.pathname!=="/storage/v1/object/sign/"+bucket+"/"+j.artifact_path||!u.searchParams.get("token"))throw Error("spoken_sign_scope");return {id,url:u.href,sha256:j.artifact_sha,ext:c.ext,byteLength:j.artifact_bytes};
}
export async function recordSpokenAcceptanceEvidence(db:DB=supabaseAdmin()){if(!spokenScope())return;const key=(process.env.FAL_API_KEY||process.env.FAL_KEY)?.trim(),billing=process.env.FAL_BILLING_KEY?.trim();if(!key||!billing)return;for(const kind of Object.keys(spokenConfigs) as SpokenKind[]){const id=process.env[acceptanceEnv(kind)]?.trim();if(!id||!uuid.safeParse(id).success||id[14]!=="7")continue;try{const prior=await db.from("platform_configs").select("value").eq("key",acceptanceKey(kind)).maybeSingle();if(prior.error)throw Error("spoken_acceptance_read");if(prior.data?.value?.state==="verified"&&prior.data.value.requestId===id)continue;const start=new Date(parseInt(id.replace(/-/g,"").slice(0,12),16)).toISOString(),bill=await receipt(kind,id,start,billing);if(!bill||bill.cost<=0)continue;const a=await artifact(kind,await json(spokenRequestBase(kind,id),{headers:{Authorization:"Key "+key}}));const c=spokenConfigs[kind],s=await db.from("platform_configs").upsert({key:acceptanceKey(kind),value:{state:"verified",model:c.model,requestId:id,actualMicroUsd:bill.cost,receiptHash:bill.hash,artifactSha256:a.sha,byteLength:a.bytes.length,checkedAt:new Date().toISOString(),verification:"provider_only_no_customer_charge"},description:"Independent Fal billed result and decoded output; no customer charge",updated_at:new Date().toISOString()},{onConflict:"key"});if(s.error)throw Error("spoken_acceptance_write");}catch{console.warn("spoken_acceptance_unconfirmed",kind);}}}
