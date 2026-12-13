import {createHash} from "node:crypto";
import {existsSync} from "node:fs";
import {resolve4} from "node:dns/promises";
import {get} from "node:https";
import {isIP} from "node:net";
import ffmpeg from "ffmpeg-static";
import {supabaseAdmin} from "@/lib/supabase";
import {prepareStudioVideoAttempt} from "./studio-video-attempt";
import {magiAudioReferenceSchema,magiAudioReferenceEnabled,stageMagiAudio,cleanupMagiAudio} from "./magi-audio-reference";
import {submitStudioAudioOnce,submitStudioVideoOnce,pollOriginalVideoResult} from "../business-provider-transport";
import {verifyBusinessVideoQuality,remuxStudioUnspecifiedSar} from "../business-video-quality";
import {liveVideoEnabled,liveVideoBucket} from "./video-live-config";
import {isolatedCustomerVideoEnvironment,readIsolatedCustomerSlots} from "./customer-video-isolated-acceptance";
import {customerVideoWorkerEnabled,customerVideoDispatchEnabled,customerVideoTariff,customerVideoUserAllowed} from "./customer-video-config";
const max=50*1024*1024;
function publicIPv4(ip:string){if(isIP(ip)!==4)return false;const [a,b,c]=ip.split(".").map(Number);return !(a===0||a===10||a===127||a>=224||(a===100&&b>=64&&b<=127)||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&(b===0||b===168||(b===88&&c===99)))||(a===198&&(b===18||b===19||(b===51&&c===100)))||(a===203&&b===0&&c===113))}
async function download(raw:string,host:string){const u=new URL(raw);if(u.protocol!=="https:"||u.hostname!==host||u.port||u.username||u.password||u.hash||!/^([a-z0-9-]+\.)+[a-z0-9-]+$/.test(host)||isIP(host))throw Error("result_host");
const ips=await resolve4(host);if(!ips.length||ips.some(x=>!publicIPv4(x)))throw Error("result_dns");return new Promise<Buffer>((resolve,reject)=>{const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),30000);const req=get(u,{signal:ctrl.signal,family:4,lookup:(_h,opts,cb)=>{if(opts.all)cb(null,[{address:ips[0],family:4}]);else cb(null,ips[0],4)},headers:{Accept:"video/mp4","Accept-Encoding":"identity"}},res=>{const len=Number(res.headers["content-length"]??0);if(res.statusCode!==200||String(res.headers["content-type"]).split(";")[0]!=="video/mp4"||!Number.isSafeInteger(len)||len<0||len>max||res.headers["content-encoding"]&&res.headers["content-encoding"]!=="identity"){res.destroy();reject(Error("result_http"));return}const chunks:Buffer[]=[];let size=0;res.on("data",b=>{size+=b.length;if(size>max)res.destroy(Error("size"));else chunks.push(b)});res.on("error",reject);res.on("aborted",()=>reject(Error("aborted")));res.on("end",()=>size<32||(len&&len!==size)?reject(Error("length")):resolve(Buffer.concat(chunks,size)))});req.on("error",reject);req.on("close",()=>clearTimeout(timer))})}
export async function videoLiveTick(options:{recoveryOnly?:boolean;customer?:boolean}={}){
 const customer=options.customer===true;
 if(customer?!customerVideoWorkerEnabled():!liveVideoEnabled())return {state:"disabled",processed:0};
 return videoTick(supabaseAdmin(),process.env.POYO_API_KEY!,process.env.CRELAVO_VIDEO_LIVE_RESULT_HOST!,customer,options.recoveryOnly===true);
}
// No public route invokes this isolated-only entry. Never reuse production database credentials.
export async function videoIsolatedCustomerTick(){
 const e=isolatedCustomerVideoEnvironment();
 if(!e||process.env.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE_PAID!=="two-magi2-4s"||!e.key||!e.host)return {state:"isolated_disabled",processed:0};
 const slots=await readIsolatedCustomerSlots(e.db);
 if(slots.some(s=>!s.user_id||!s.dispatch_approved))return {state:"isolated_approval_required",processed:0};
 return videoTick(e.db,e.key,e.host,true,false,slots.map(s=>({id:s.reservation_id,owner:s.user_id!})));
}
async function videoTick(db:ReturnType<typeof supabaseAdmin>,key:string,host:string,customer:boolean,recoveryOnly:boolean,isolated?:{id:string;owner:string}[]){
 const ffmpegBin=isolated?"/usr/bin/ffmpeg":ffmpeg;
 const pilotOwner=process.env.CRELAVO_VIDEO_LIVE_CANARY_ID!;
 if(!customer){
  const account=await db.auth.admin.getUserById(pilotOwner);if(account.error||!account.data.user?.email_confirmed_at||!process.env.ADMIN_EMAIL?.trim()||account.data.user.email?.trim().toLowerCase()!==process.env.ADMIN_EMAIL.trim().toLowerCase())return {state:"owner_unverified",processed:0};
 }
 const query=db.from("studio_video_live_reservations").select("id,user_id,quote_hash,pack_id,credits,duration,aspect,prompt,estimated_micro_usd,state,tariff_version").eq("state","reserved");
 const lane=customer?query.eq("tariff_version",customerVideoTariff):query.eq("user_id",pilotOwner).eq("tariff_version",process.env.CRELAVO_VIDEO_LIVE_TARIFF_VERSION!);
 const rows=await (isolated?lane.in("id",isolated.map(s=>s.id)):lane).order("created_at").order("id").limit(1);
 if(rows.error)throw Error("queue");const r=rows.data?.[0];if(!r)return {state:"idle",processed:0};
 const owner=r.user_id;
 if(isolated&&!isolated.some(s=>s.id===r.id&&s.owner===owner))throw Error("isolated_scope");
 if(r.duration!==4||r.pack_id!=="controlled_1080p_video_test"||r.credits!==600||r.tariff_version!==(customer?customerVideoTariff:process.env.CRELAVO_VIDEO_LIVE_TARIFF_VERSION)||r.estimated_micro_usd!==320000||(!customer&&owner!==pilotOwner))throw Error("scope");
 const {tariff_version,...input}=r;
 const binding=isolated?null:await db.from("studio_video_live_reservations").select("audio_reference_id,audio_reference_sha256").eq("id",r.id).eq("user_id",owner).maybeSingle();
 if(binding&&(binding.error||!binding.data))throw Error("audio_reference_binding_unavailable");
 const audio=binding?.data;
 const ref=audio?.audio_reference_id==null&&audio?.audio_reference_sha256==null?undefined:magiAudioReferenceSchema.parse({id:audio?.audio_reference_id,sha256:audio?.audio_reference_sha256});
 if(ref&&(!customer||isolated))throw Error("audio_reference_scope");
 const p=prepareStudioVideoAttempt(input,ref);
 const cleanup=async()=>{if(ref){try{await cleanupMagiAudio(db,owner,r.id,ref)}catch{console.warn("magi_audio_cleanup_review")}}};
 const attempts=await db.from("studio_video_live_attempts").select("state,task_id,request_hash,reported_credits").eq("reservation_id",r.id).eq("user_id",owner).maybeSingle();if(attempts.error)throw Error("attempt");
 const rpc=async(name:string,args:Record<string,unknown>)=>{const x=await db.rpc(name,args);if(x.error)throw Error("rpc_unconfirmed");return x.data};
 const observe=(state:string,task:string|null,credits:number|null)=>rpc("studio_video_live_observe",{p_user:owner,p_id:r.id,p_request:p.requestHash,p_state:state,p_task:task,p_credits:credits});
 const a=attempts.data;
 if(!a){
  if(recoveryOnly)return {state:"existing_provider_task_required",processed:0};
  if(customer){
   // The runtime switch is independent from the database's budget policy. Existing
   // submitted jobs can still be polled when new dispatch is disabled.
   if(!isolated&&(!customerVideoDispatchEnabled()||!customerVideoUserAllowed(owner)))return {state:"customer_dispatch_disabled",processed:0};
   const policy=await db.from("studio_video_customer_policy").select("enabled").eq("singleton",true).maybeSingle();
   if(policy.error||policy.data?.enabled!==true)return {state:"customer_policy_disabled",processed:0};
   const account=await db.auth.admin.getUserById(owner);
   if(account.error||!account.data.user?.email_confirmed_at||account.data.user.id!==owner||(isolated&&account.data.user.app_metadata?.crelavo_fixture!=="magi2-two-customer-v1"))return {state:"customer_unverified",processed:0};
  }
  const l=await db.from("studio_video_live_releases").select("expires_at").eq("reservation_id",r.id).eq("user_id",owner).maybeSingle();if(l.error||!l.data)throw Error("release");if(Date.parse(l.data.expires_at)<=Date.now()){await rpc("studio_video_live_cancel",{p_user:owner,p_id:r.id});await cleanup();return {state:"expired",processed:1}}
  if(!ffmpegBin||!existsSync(ffmpegBin))throw Error("ffmpeg_unavailable");
  const balance=await fetch("https://api.poyo.ai/api/user/balance",{headers:{Authorization:"Bearer "+key,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(8000)});if(!balance.ok)return {state:"provider_balance_unconfirmed",processed:0};const bdata=await balance.json();if(bdata.code!==200||typeof bdata.data?.credits_amount!=="number"||bdata.data.credits_amount<64)return {state:"provider_balance_insufficient",processed:0};
  const b=await db.storage.getBucket(liveVideoBucket);if(b.error||b.data?.public!==false||Number(b.data.file_size_limit)!==max||b.data.allowed_mime_types?.join(",")!=="video/mp4")throw Error("storage_unverified");
  const claim=async(hash:string)=>hash===p.requestHash&&await rpc("studio_video_live_claim",{p_user:owner,p_id:r.id,p_quote:p.quoteHash,p_request:hash})===true;
  let signed:string|undefined;
  if(ref){if(!magiAudioReferenceEnabled())return {state:"audio_reference_disabled",processed:0};try{signed=await stageMagiAudio(db,owner,r.id,ref)}catch{await rpc("studio_video_live_cancel",{p_user:owner,p_id:r.id});await cleanup();return {state:"audio_reference_unavailable_refunded",processed:1}}}
  if(ref&&!signed)throw Error("audio_reference_url_missing");
  const result=ref&&signed?await submitStudioAudioOnce(input,ref,signed,key,claim,fetch):await submitStudioVideoOnce(input,key,claim,fetch);
  await observe(result.observation,result.taskId,null);return {state:result.observation,processed:1};
 }
 if(a.request_hash!==p.requestHash||!a.task_id||!["accepted","finished_review","failed_review"].includes(a.state))return {state:"manual_review",processed:0};
 if(a.state==="failed_review"){await cleanup();if(a.reported_credits===0)await rpc("studio_video_live_release_failed",{p_user:owner,p_id:r.id,p_task:a.task_id});return {state:"failed_review",processed:1}}
 const task=a.task_id;
 const result=await pollOriginalVideoResult(task,key,fetch),o=result.observation;
 if(o.observation!=="terminal_review")return {state:o.observation,processed:1};
 if(o.providerState==="failed"){await cleanup();await observe("failed_review",task,o.reportedCredits);if(o.reportedCredits===0)await rpc("studio_video_live_release_failed",{p_user:owner,p_id:r.id,p_task:task});return {state:"failed_review",processed:1}}
 if(o.providerState!=="finished"||!result.candidate||(o.reportedCredits!==56&&o.reportedCredits!==64)||!ffmpegBin||!existsSync(ffmpegBin))return {state:"cost_or_result_review",processed:1};
 await cleanup();
 await observe("finished_review",task,o.reportedCredits);
 const receiptHash=createHash("sha256").update(JSON.stringify({provider:"poyo",model:"magi-2",taskId:task,status:"finished",credits_amount:o.reportedCredits})).digest("hex");
 await rpc("studio_video_live_record_usage",{p_user:owner,p_id:r.id,p_task:task,p_credits:o.reportedCredits,p_sha:receiptHash});
 let bytes=await download(result.candidate.url,host);
 const qualityInput={owner,jobId:r.id,duration:4,aspect:r.aspect as "16:9"|"9:16"|"1:1"};
 let proof:Awaited<ReturnType<typeof verifyBusinessVideoQuality>>,normalizedSquarePixels=false;
 try{proof=await verifyBusinessVideoQuality(bytes,ffmpegBin,qualityInput,4);}
 catch(error){
  // Never repair a wrong resolution or explicit non-square pixel ratio.
  if(!(error instanceof Error)||error.message!=="creative_video_unspecified_sar")throw error;
  bytes=await remuxStudioUnspecifiedSar(bytes,ffmpegBin,qualityInput.aspect);
  proof=await verifyBusinessVideoQuality(bytes,ffmpegBin,qualityInput,4);
  normalizedSquarePixels=true;
 }
 const bucket=await db.storage.getBucket(liveVideoBucket);if(bucket.error||bucket.data?.public!==false||Number(bucket.data.file_size_limit)!==max||bucket.data.allowed_mime_types?.join(",")!=="video/mp4")throw Error("storage");
 const store=db.storage.from(liveVideoBucket);await store.upload(proof.object,new Uint8Array(bytes),{contentType:"video/mp4",upsert:false,cacheControl:"0"});
 const read=await store.download(proof.object);if(read.error||!read.data||read.data.size!==proof.byteLength||createHash("sha256").update(Buffer.from(await read.data.arrayBuffer())).digest("hex")!==proof.sha256)throw Error("readback");
 await rpc("studio_video_live_record",{p_user:owner,p_id:r.id,p_task:task,p_sha:proof.sha256,p_bytes:proof.byteLength,p_width:proof.width,p_height:proof.height,p_video:proof.videoSeconds,p_audio:proof.audioSeconds});
 const settled=await rpc("studio_video_live_settle",{p_user:owner,p_id:r.id,p_task:task,p_sha:proof.sha256,p_actual:o.reportedCredits*5000,p_evidence:"poyo-status:"+receiptHash});
 return {state:settled.state,processed:1,normalizedSquarePixels};
}
