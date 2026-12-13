import "server-only";
import {createHash} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import ffmpeg from "ffmpeg-static";
import {z} from "zod";
const execute=promisify(execFile);
import {supabaseAdmin} from "@/lib/supabase";
const origin="https://yahegfagwxvixjnybkaw.supabase.co",bucket="studio-final-private",table="studio_music_customer_jobs",model="fal-ai/minimax-music/v2",max=12582912;
export const musicCredits=350,musicCap=50000;
type DB=ReturnType<typeof supabaseAdmin>;
export function musicScope(env=process.env){return env.VERCEL_ENV==="production"&&env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")===origin&&env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"}
export function musicAdmission(env=process.env){return musicScope(env)&&env.CRELAVO_MUSIC_CUSTOMER_ENABLED==="1"&&!!(env.FAL_API_KEY||env.FAL_KEY)?.trim()&&!!ffmpeg&&!!env.FAL_BILLING_KEY?.trim()&&(env.CRON_SECRET?.trim().length??0)>=24}
export function musicHash(owner:string,prompt:string){return createHash("sha256").update(JSON.stringify({version:"minimax-music-2-mp3-v1",owner,prompt,credits:musicCredits,cap:musicCap,model,sampleRate:44100,bitrate:128000,format:"mp3"})).digest("hex")}
const acceptanceKey="studio_music_provider_acceptance_v1";
export async function musicPolicy(db:DB){
 const [r,a]=await Promise.all([db.from("studio_music_customer_policy").select("enabled,credits,cap_micro_usd,daily_micro_usd").eq("singleton",true).maybeSingle(),db.from("platform_configs").select("value").eq("key",acceptanceKey).maybeSingle()]);
 const proof=a.data?.value;
 return !r.error&&r.data?.enabled===true&&r.data.credits===musicCredits&&r.data.cap_micro_usd===musicCap&&r.data.daily_micro_usd===100000&&!a.error&&proof?.state==="verified"&&proof?.model===model&&proof?.requestId===process.env.CRELAVO_MUSIC_ACCEPTANCE_REQUEST_ID&&Number.isSafeInteger(proof?.actualMicroUsd)&&proof.actualMicroUsd>0&&proof.actualMicroUsd<=musicCap&&/^[a-f0-9]{64}$/.test(proof?.receiptHash??"")&&/^[a-f0-9]{64}$/.test(proof?.artifactSha256??"");
}
export async function musicTransition(db:DB,owner:string,id:string,hash:string,action:string,extra:Record<string,unknown>={}){const r=await db.rpc("studio_music_customer_transition",{p_user:owner,p_id:id,p_action:action,p_hash:hash,...extra});if(r.error)throw Error(r.error.message);return r.data}
async function read(url:string,options:RequestInit={},limit=250000){
 const r=await fetch(url,{...options,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error("music_http_"+r.status);const reader=r.body?.getReader();if(!reader)throw Error("music_body_missing");const parts:Buffer[]=[];let size=0;try{for(;;){const v=await reader.read();if(v.done)break;size+=v.value.length;if(size>limit)throw Error("music_body_limit");parts.push(Buffer.from(v.value));}}finally{await reader.cancel().catch(()=>{})}return Buffer.concat(parts,size);
}
const json=async(url:string,options:RequestInit)=>JSON.parse((await read(url,options)).toString("utf8"));
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const musicBrief=z.strictObject({prompt:z.string().trim().min(10).max(300),lyrics_prompt:z.string().trim().min(10).max(1000)});
export function parseMusicBrief(raw:string){const p=musicBrief.parse(JSON.parse(raw));if(JSON.stringify(p)!==raw||raw.length>1800)throw Error("music_brief_scope");return p;}
export async function verifyMusicMedia(bytes:Buffer){
 if(!ffmpeg||bytes.length<1024||bytes.length>max)throw Error("music_artifact_invalid");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-song-")),path=join(dir,"source.mp3");
 try{
  await writeFile(path,bytes);
  const r=await execute(ffmpeg,["-hide_banner","-nostdin","-xerror","-protocol_whitelist","file,pipe","-f","mp3","-i",path,"-map","0:a:0","-vn","-sn","-dn","-f","null","-"],{timeout:20000,maxBuffer:1024*1024});
  const duration=r.stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/),seconds=duration?Number(duration[1])*3600+Number(duration[2])*60+Number(duration[3]):0;
  if(!/Audio: mp3[^\n]*44100 Hz/.test(r.stderr)||!Number.isFinite(seconds)||seconds<5||seconds>360)throw Error("music_audio_review");
  return {bytes,sha:createHash("sha256").update(bytes).digest("hex"),seconds};
 }finally{await rm(dir,{recursive:true,force:true});}
}
export function musicRequestBase(task:string){if(!uuid.test(task))throw Error("music_request_scope");return "https://queue.fal.run/fal-ai/minimax-music/requests/"+task;}
async function receipt(task:string,claimedAt:string,key:string){
 const start=Date.parse(claimedAt);if(!uuid.test(task)||!Number.isFinite(start)||start>Date.now()||Date.now()-start>604800000)throw Error("music_billing_window");
 const u=new URL("https://api.fal.ai/v1/models/billing-events");u.searchParams.set("request_id",task);u.searchParams.set("endpoint_id",model);u.searchParams.set("start",new Date(start-300000).toISOString());u.searchParams.set("end",new Date().toISOString());u.searchParams.set("limit","100");
 const b=await json(u.href,{headers:{Authorization:"Key "+key}});
 if(b.has_more!==false||b.next_cursor!==null||!Array.isArray(b.billing_events)||b.billing_events.length>1)throw Error("music_receipt_review");
 if(!b.billing_events.length)return null;
 const v=b.billing_events[0],when=Date.parse(v.timestamp);
 if(v.request_id!==task||v.endpoint_id!==model||!Number.isFinite(when)||when<start-300000||when>Date.now()+60000||typeof v.cost_total!=="number"||!Number.isFinite(v.cost_total)||v.cost_total<0||!Number.isSafeInteger(v.cost_estimate_nano_usd)||Math.abs(v.cost_total*1e9-v.cost_estimate_nano_usd)>1)throw Error("music_receipt_mismatch");
 const cost=Math.ceil(v.cost_estimate_nano_usd/1000);if(cost>musicCap)throw Error("music_cost_review");
 return {cost,hash:createHash("sha256").update(JSON.stringify(v)).digest("hex")};
}
async function privateBucket(db:DB){const b=await db.storage.getBucket(bucket);if(b.error||b.data?.public!==false||(b.data.allowed_mime_types!=null&&!b.data.allowed_mime_types.includes("audio/mpeg")))throw Error("music_storage_unverified");return db.storage.from(bucket)}
export async function musicCustomerTick(){
 if(!musicScope())return "disabled";
 const db=supabaseAdmin(),q=await db.from(table).select("*").in("state",["reserved","claimed","submitted","reconcile_required"]).order("created_at").limit(1);
 if(q.error)throw Error("music_queue_unavailable");const j=q.data?.[0];if(!j)return "idle";
 const owner=j.user_id,id=j.id,hash=j.plan_hash;
 if(!uuid.test(owner)||!uuid.test(id)||j.credits!==musicCredits||j.cap_micro_usd!==musicCap||hash!==musicHash(owner,j.prompt))throw Error("music_job_scope");
 const call=(action:string,extra:Record<string,unknown>={})=>musicTransition(db,owner,id,hash,action,extra);
 if(j.state==="claimed"||j.state==="reconcile_required")return "review_required";
 const key=(process.env.FAL_API_KEY||process.env.FAL_KEY)?.trim(),billing=process.env.FAL_BILLING_KEY?.trim();
 if(j.state==="reserved"){
  if(Date.parse(j.expires_at)<=Date.now()){await call("cancel");return "expired_refunded"}
  if(!musicAdmission()||!await musicPolicy(db)||!key||!billing)return "admission_disabled";
  const auth={Authorization:"Key "+key};const prices=await json("https://api.fal.ai/v1/models/pricing?endpoint_id="+encodeURIComponent(model),{headers:auth}),price=prices.prices?.[0];
  if(prices.prices?.length!==1||prices.has_more||price.endpoint_id!==model||price.currency!=="USD"||price.unit!=="generations"||typeof price.unit_price!=="number"||price.unit_price<=0||price.unit_price>.05)return "price_review";
  const user=await db.auth.admin.getUserById(owner);if(user.error||!user.data.user?.email_confirmed_at){await call("cancel");return "owner_unverified_refunded";}
  const brief=parseMusicBrief(j.prompt);await privateBucket(db);const claim=await call("claim");if(claim.state!=="claimed")return "not_claimed";
  const task=await json("https://queue.fal.run/"+model,{method:"POST",headers:{...auth,"Content-Type":"application/json"},body:JSON.stringify({...brief,audio_setting:{sample_rate:44100,bitrate:128000,format:"mp3"},enable_safety_checker:true})});
  if(typeof task.request_id!=="string"||!uuid.test(task.request_id))throw Error("music_submit_unconfirmed");
  await call("submit",{p_task:task.request_id});return "submitted";
 }
 if(j.state!=="submitted"||!key||!billing||!uuid.test(j.request_id))return "review_required";
 const auth={Authorization:"Key "+key},task=j.request_id,base=musicRequestBase(task);
 const state=await json(base+"/status",{headers:auth});if(["IN_QUEUE","IN_PROGRESS"].includes(state.status))return "processing";
 if(!["COMPLETED","FAILED"].includes(state.status))return "review_required";
 const bill=await receipt(task,j.claimed_at,billing);if(!bill)return "billing_pending";
 if(state.status==="FAILED"){if(bill.cost!==0)return "charged_failure_review";await call("fail",{p_task:task,p_receipt:bill.hash,p_cost:0});return "refunded"}
 if(bill.cost<=0)return "billing_review";
 const out=await json(base,{headers:auth});
 if(out.audio?.content_type!=="audio/mpeg"||typeof out.audio?.url!=="string")throw Error("music_output_review");
 const u=new URL(out.audio.url);
 if(u.protocol!=="https:"||u.username||u.password||u.port||!(u.hostname.endsWith(".fal.media")||u.hostname==="fal.media"))throw Error("music_output_host");
 const {bytes,sha}=await verifyMusicMedia(await read(u.href,{},max)),path="music/"+owner+"/"+id+"/"+sha+".mp3",store=await privateBucket(db);
 await store.upload(path,bytes,{contentType:"audio/mpeg",upsert:false,cacheControl:"0"});
 const obj=await store.download(path);if(obj.error||!obj.data||obj.data.size!==bytes.length||obj.data.type.split(";")[0]!=="audio/mpeg"||createHash("sha256").update(Buffer.from(await obj.data.arrayBuffer())).digest("hex")!==sha)throw Error("music_readback");
 await call("settle",{p_task:task,p_receipt:bill.hash,p_cost:bill.cost,p_sha:sha,p_bytes:bytes.length});return "settled";
}
export async function signMusicCustomerAudio(db:DB,owner:string,id:string,mode:"download"|"preview"){
 if(!musicScope())return null;
 const r=await db.from(table).select("state,credits,cap_micro_usd,actual_micro_usd,receipt_hash,artifact_sha,artifact_bytes,artifact_path,request_id").eq("id",id).eq("user_id",owner).maybeSingle();
 if(r.error||!r.data)return null;const j=r.data;
 if(j.state!=="settled"||j.credits!==musicCredits||j.cap_micro_usd!==musicCap||!uuid.test(j.request_id)||!Number.isSafeInteger(j.actual_micro_usd)||j.actual_micro_usd<1||j.actual_micro_usd>musicCap||!/^[a-f0-9]{64}$/.test(j.receipt_hash)||!/^[a-f0-9]{64}$/.test(j.artifact_sha)||!Number.isSafeInteger(j.artifact_bytes)||j.artifact_bytes<1024||j.artifact_bytes>max||j.artifact_path!=="music/"+owner+"/"+id+"/"+j.artifact_sha+".mp3")throw Error("music_delivery_unverified");
 const store=await privateBucket(db),obj=await store.download(j.artifact_path);
 if(obj.error||!obj.data||obj.data.size!==j.artifact_bytes||obj.data.type.split(";")[0]!=="audio/mpeg"||createHash("sha256").update(Buffer.from(await obj.data.arrayBuffer())).digest("hex")!==j.artifact_sha)throw Error("music_readback");
 const s=await store.createSignedUrl(j.artifact_path,60,{download:mode==="download"});if(s.error||!s.data?.signedUrl)throw Error("music_sign");const u=new URL(s.data.signedUrl);if(u.origin!==origin||u.pathname!=="/storage/v1/object/sign/"+bucket+"/"+j.artifact_path||!u.searchParams.get("token"))throw Error("music_sign_scope");
 return {id,url:u.href,expiresIn:60 as const,mode,sha256:j.artifact_sha,byteLength:j.artifact_bytes};
}

/** Read-only acceptance of the exact synthetic test request from the configured account.
 * No new provider job, no customer reservation, no synthetic billing record. */
export async function recordMusicAcceptanceEvidence(db:DB=supabaseAdmin()){
 const id=process.env.CRELAVO_MUSIC_ACCEPTANCE_REQUEST_ID?.trim(),key=(process.env.FAL_API_KEY||process.env.FAL_KEY)?.trim(),billing=process.env.FAL_BILLING_KEY?.trim();
 if(!musicScope()||!id||!uuid.test(id)||id[14]!=="7"||!key||!billing)return;
 const prior=await db.from("platform_configs").select("value").eq("key",acceptanceKey).maybeSingle();
 if(prior.error)throw Error("music_acceptance_read");
 if(prior.data?.value?.state==="verified"&&prior.data.value.requestId===id)return;
 const start=new Date(parseInt(id.replace(/-/g,"").slice(0,12),16)).toISOString();
 const bill=await receipt(id,start,billing);if(!bill||bill.cost<=0)return;
 const result=await json(musicRequestBase(id),{headers:{Authorization:"Key "+key}});
 if(result.audio?.content_type!=="audio/mpeg"||typeof result.audio?.url!=="string")throw Error("music_acceptance_result");
 const url=new URL(result.audio.url);
 if(url.protocol!=="https:"||url.username||url.password||url.port||!(url.hostname==="fal.media"||url.hostname.endsWith(".fal.media")))throw Error("music_acceptance_host");
 const artifact=await verifyMusicMedia(await read(url.href,{},max));
 const saved=await db.from("platform_configs").upsert({key:acceptanceKey,value:{state:"verified",model,requestId:id,actualMicroUsd:bill.cost,receiptHash:bill.hash,artifactSha256:artifact.sha,byteLength:artifact.bytes.length,checkedAt:new Date().toISOString(),verification:"provider_only_no_customer_charge"},description:"Independent Fal billing and decoded MP3 evidence from exact synthetic test; not a customer settlement",updated_at:new Date().toISOString()},{onConflict:"key"});
 if(saved.error)throw Error("music_acceptance_write");
}
