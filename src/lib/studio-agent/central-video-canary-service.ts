import {z} from "zod";
import {stageEnvironment} from "./stage-environment";
import {stageJob,stageView} from "./stage-service";
import {videoCanaryPlan} from "./central-video-canary-plan";
import {centralVideoSubmit,centralVideoPoll,type VideoRunnerDeps} from "./central-video-runner";
import {centralVideoPrivateStore} from "./central-video-private-store";
import {analyzeVerifiedSceneCuts,trimVerifiedVideo} from "./verified-video-edit";
import {preparePrivateVideoDelivery,readPrivateVideoDelivery,verifiedVideoPath} from "./central-video-delivery";
import {assertFfmpegAvailable} from "../ffmpeg-runtime";
import {validateProductionSafety} from "../content-safety";
import {rejectSuspiciousText} from "../security";
import {RunwayVideoInput} from "./runway-central-video";
const uuid=z.string().uuid();
export function centralVideoCanaryEnvironment(){
 const e=stageEnvironment(),job=process.env.STUDIO_VIDEO_TEST_JOB_ID?.trim()??"",key=process.env.STUDIO_VIDEO_TEST_PROVIDER_KEY?.trim()??"",maximumMicroUSD=Number(process.env.STUDIO_VIDEO_TEST_MAX_MICRO_USD);
 // No public/production path. Never substitute the production provider key.
 if(!e||e.scope!=="isolated"||process.env.STUDIO_VIDEO_TEST_ENABLED!=="true"||!uuid.safeParse(e.canary).success||!uuid.safeParse(job).success||!key||!Number.isSafeInteger(maximumMicroUSD)||maximumMicroUSD<240000||maximumMicroUSD>1200000)return null;
 const origins=(process.env.STUDIO_VIDEO_TEST_OUTPUT_ORIGINS??"").split(",").map(v=>v.trim()).filter(Boolean);
 if(!origins.length||origins.length>8||origins.some(s=>{try{const u=new URL(s);return u.protocol!=="https:"||u.origin!==s||!!u.username||!!u.password||!!u.port||!u.hostname.endsWith(".cloudfront.net")}catch{return true}}))return null;
 return {e,job,key,maximumMicroUSD,origins};
}
export type VideoCanaryEnv=NonNullable<ReturnType<typeof centralVideoCanaryEnvironment>>;
export async function canaryVideoQuote(env:VideoCanaryEnv,user:string,raw:unknown){
 if(user!==env.e.canary)throw Error("canary_owner_required");
 const wallet=await env.e.db.from("credit_balances").select("balance,reserved").eq("user_id",user).maybeSingle();
 if(wallet.error||!wallet.data)throw Error("wallet_unavailable");
 const plan=videoCanaryPlan(raw,user,env.job,env.maximumMicroUSD,Math.max(0,Number(wallet.data.balance)-Number(wallet.data.reserved)));
 if(!validateProductionSafety([plan.title,plan.steps[0].input.prompt]).ok||!rejectSuspiciousText([plan.title,plan.steps[0].input.prompt]).ok)throw Error("invalid_brief");
 return plan;
}
export async function canaryVideoCreate(env:VideoCanaryEnv,user:string,raw:unknown,approvedHash:string,approvedCredits:number){
 const plan=await canaryVideoQuote(env,user,raw);
 if(plan.planHash!==approvedHash||plan.totalCredits!==approvedCredits)throw Error("quote_changed");
 // An explicit one-job fixture only. Persist the approved plan, not an AI tool request.
 const r=await env.e.db.rpc("studio_stage_create",{p_user:user,p_job:env.job,p_category:"video",p_title:plan.title,p_hash:plan.planHash,p_tariff:plan.tariffVersion,p_steps:plan.steps,p_auto:plan.autoResume});
 if(r.error)throw Error("video_create_unconfirmed");
 return canaryVideoView(env,user);
}
export async function canaryVideoView(env:VideoCanaryEnv,user:string){
 if(user!==env.e.canary)throw Error("canary_owner_required");
 const job=await stageJob(env.e,user,env.job);if(!job||job.category!=="video"||job.tariff_version!=="central-runway-v1")return null;
 const view=await stageView(env.e,user,env.job);const result=await env.e.db.from("central_video_runs").select("ordinal,state,task_id,updated_at").eq("job_id",env.job).eq("user_id",user).order("ordinal");
 if(result.error)throw Error("video_journal_unavailable");
 return {...view,enabled:true,testOnly:true,provider:"runway",model:"gen4.5",runs:(result.data??[]).map(r=>({ordinal:r.ordinal,state:r.state,providerTaskRecorded:!!r.task_id,updatedAt:r.updated_at})),deliveryAvailable:job.state==="ready"};
}
export async function canaryVideoTick(env:VideoCanaryEnv,user:string,automatic=false,pollOnly=false){
 if(user!==env.e.canary)throw Error("canary_owner_required");
 const job=await stageJob(env.e,user,env.job);if(!job||job.category!=="video"||job.tariff_version!=="central-runway-v1")return {state:"not_found"};
 if(!["running","queued","paused_credits"].includes(job.state))return {state:job.state};
 if(pollOnly&&job.state!=="running")return {state:job.state};
 if(automatic&&job.state!=="running"&&!job.auto_resume)return {state:job.state};
 const step=await env.e.db.from("studio_stage_steps").select("input,credits,state,ordinal").eq("job_id",env.job).in("state",["pending","claimed"]).order("ordinal").limit(1).maybeSingle();
 if(step.error||!step.data)return {state:"review"};
 const input=RunwayVideoInput.parse(step.data.input);
 const quote=await canaryVideoQuote(env,user,{jobId:env.job,title:job.title,input,autoResume:job.auto_resume});
 if(quote.planHash!==job.plan_hash||quote.totalCredits!==job.total_credits||quote.totalCredits!==step.data.credits||step.data.ordinal!==0)return {state:"review",code:"approved_plan_or_tariff_changed"};
 // Fail before reserving credits or creating a paid task if runtime/storage are missing.
 const ffmpeg=assertFfmpegAvailable(),store=await centralVideoPrivateStore(env.e.db);
 const deps:VideoRunnerDeps={enabled:()=>!!centralVideoCanaryEnvironment(),key:env.key,rpc:async(name,args)=>{const r=await env.e.db.rpc(name,args);return {data:r.data,error:r.error}},prepareDelivery:(id,url,v)=>preparePrivateVideoDelivery(id,url,env.origins,ffmpeg,store,fetch,{width:v.aspect==="16:9"?1280:720,height:v.aspect==="16:9"?720:1280,durationSeconds:v.duration})};
 return job.state==="running"?centralVideoPoll(user,env.job,deps):centralVideoSubmit(user,env.job,job.plan_hash,deps);
}
async function canaryVideoSource(env:VideoCanaryEnv,user:string){
 if(user!==env.e.canary)throw Error("canary_owner_required");
 const job=await stageJob(env.e,user,env.job);if(!job||job.category!=="video"||job.tariff_version!=="central-runway-v1"||job.state!=="ready"||job.spent_credits!==job.total_credits)throw Error("video_not_ready");
 const r=await env.e.db.from("central_video_runs").select("proof").eq("job_id",env.job).eq("user_id",user).eq("ordinal",0).eq("state","ready").maybeSingle();
 if(r.error||!r.data?.proof)throw Error("video_not_ready");
 const store=await centralVideoPrivateStore(env.e.db),proof=r.data.proof as {path:string};
 const bytes=await readPrivateVideoDelivery({owner:user,job:env.job,ordinal:0},proof,store.read);
 return {store,proof,bytes};
}
export async function canaryVideoDownload(env:VideoCanaryEnv,user:string,download:boolean){
 const source=await canaryVideoSource(env,user);
 return source.store.sign(source.proof.path,download);
}
export async function canaryVideoAnalyze(env:VideoCanaryEnv,user:string){
 const {bytes}=await canaryVideoSource(env,user);
 return analyzeVerifiedSceneCuts(bytes,assertFfmpegAvailable());
}
export async function canaryVideoEdit(env:VideoCanaryEnv,user:string,raw:unknown){
 const {store,bytes}=await canaryVideoSource(env,user);
 const result=await trimVerifiedVideo(bytes,raw,assertFfmpegAvailable());
 const id={owner:user,job:env.job,ordinal:1},path=verifiedVideoPath(id,result.proof.sha256);
 await store.put(path,result.bytes);
 await readPrivateVideoDelivery(id,{...result.proof,path},store.read);
 return {url:await store.sign(path,false),durationSeconds:result.proof.durationSeconds,width:result.proof.width,height:result.proof.height,sha256:result.proof.sha256,testOnly:true};
}
