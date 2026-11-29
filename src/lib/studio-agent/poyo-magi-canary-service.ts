import {extractContinuityFrame} from "./video-continuity-frame";
import {pollPoyoMagi} from "./poyo-magi-central-video";
import {z} from "zod";
import {createClient} from "@supabase/supabase-js";
import {stageJob,stageView} from "./stage-service";
import {poyoMagiCanaryPlan} from "./poyo-magi-canary-plan";
import {poyoCanarySubmit,poyoCanaryPoll,type PoyoRunnerDeps} from "./poyo-magi-canary-runner";
import {preparePoyoMagiDelivery} from "./poyo-magi-delivery";
import {centralVideoPrivateStore} from "./central-video-private-store";
import {readPrivateVideoDelivery} from "./central-video-delivery";
import {assertPoyoFfmpegAvailable} from "./poyo-ffmpeg-runtime";
import {validateProductionSafety} from "../content-safety";
import {rejectSuspiciousText} from "../security";
import type {StageEnvironment} from "./stage-environment";
const uuid=z.string().uuid();
const testDb="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const tariff="central-poyo-magi-canary-v1";
export function poyoCanaryEnvironment(){
 const env=process.env,owner=env.STUDIO_POYO_TEST_USER_ID?.trim()??"",job=env.STUDIO_POYO_TEST_JOB_ID?.trim()??"",key=env.POYO_API_KEY?.trim()??"";
 if(env.VERCEL_ENV!=="preview"||env.STUDIO_POYO_TEST_ENABLED!=="true"||env.STUDIO_POYO_TEST_DATABASE_URL!==testDb||!env.STUDIO_AGENT_TEST_SERVICE_KEY||!uuid.safeParse(owner).success||!uuid.safeParse(job).success||!key||env.STUDIO_POYO_TEST_MAX_MICRO_USD!=="320000")return null;
 const configured=(env.STUDIO_POYO_TEST_OUTPUT_ORIGINS??"").split(",").map(s=>s.trim()).filter(Boolean);
 const origins=["https://cdn.doculator.org"];
 // Explicit provider-controlled origin only, not a wildcard or user URL.
 if(configured.length!==1||!["https://storage.poyo.ai","https://cdn.doculator.org"].includes(configured[0]))return null;
 // Legacy preview configuration is accepted for compatibility, but downloads use only the verified CDN.
 const e:StageEnvironment={db:createClient(testDb,env.STUDIO_AGENT_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}}),scope:"isolated",editKey:"",key:"",canary:owner};
 return {e,owner,job,key,origins,maximumMicroUSD:320000};
}
export type PoyoEnv=NonNullable<ReturnType<typeof poyoCanaryEnvironment>>;
function check(e:PoyoEnv,user:string){if(user!==e.owner)throw Error("canary_owner_required");}
export async function poyoQuote(e:PoyoEnv,user:string,raw:unknown){
 check(e,user);
 const w=await e.e.db.from("credit_balances").select("balance,reserved").eq("user_id",user).maybeSingle();
 if(w.error||!w.data)throw Error("wallet_unavailable");
 const p=poyoMagiCanaryPlan(raw,user,e.job,e.maximumMicroUSD,Math.max(0,Number(w.data.balance)-Number(w.data.reserved)));
 if(!validateProductionSafety([p.title,p.steps[0].input.prompt]).ok||!rejectSuspiciousText([p.title,p.steps[0].input.prompt]).ok)throw Error("invalid_brief");
 return p;
}
export async function poyoCreate(e:PoyoEnv,user:string,raw:unknown,hash:string,credits:number){
 const p=await poyoQuote(e,user,raw);
 if(p.planHash!==hash||p.totalCredits!==credits||!p.creditCheck.ok)throw Error("quote_or_balance_changed");
 const r=await e.e.db.rpc("studio_stage_create",{p_user:user,p_job:e.job,p_category:"video",p_title:p.title,p_hash:p.planHash,p_tariff:tariff,p_steps:p.steps,p_auto:false});
 if(r.error)throw Error("job_create_unconfirmed");
 return poyoView(e,user);
}
export async function poyoView(e:PoyoEnv,user:string){
 check(e,user);const j=await stageJob(e.e,user,e.job);if(!j)return null;
 if(j.category!=="video"||j.tariff_version!==tariff)throw Error("wrong_job");
 const v=await stageView(e.e,user,e.job),r=await e.e.db.from("central_poyo_runs").select("state,task_id").eq("job_id",e.job).eq("user_id",user).order("ordinal");
 if(!v||r.error)throw Error("journal_unavailable");
 return {...v,enabled:true,testOnly:true,provider:"poyo",model:"magi-2",runs:(r.data??[]).map(x=>({state:x.state,providerTaskRecorded:!!x.task_id})),deliveryAvailable:j.state==="ready"};
}
export async function poyoTick(e:PoyoEnv,user:string,pollOnly:boolean){
 check(e,user);const j=await stageJob(e.e,user,e.job);
 if(!j||j.category!=="video"||j.tariff_version!==tariff)return {state:"not_found"};
 if(!["queued","paused_credits","running"].includes(j.state)||pollOnly&&j.state!=="running")return {state:j.state};
 const s=await e.e.db.from("studio_stage_steps").select("input,credits,ordinal").eq("job_id",e.job).eq("ordinal",0).single();
 if(s.error||!s.data)throw Error("step_unavailable");
 const p=await poyoQuote(e,user,{jobId:e.job,title:j.title,input:s.data.input,autoResume:false});
 if(p.planHash!==j.plan_hash||p.totalCredits!==j.total_credits||p.totalCredits!==s.data.credits||s.data.ordinal!==0)throw Error("quote_changed");
 let ffmpeg:string;
 try{ffmpeg=assertPoyoFfmpegAvailable();}catch{throw Error("poyo_preflight_ffmpeg_unavailable");}
 const store=await centralVideoPrivateStore(e.e.db,50_000_000).catch(()=>{throw Error("poyo_preflight_private_storage_unavailable");});
 const d:PoyoRunnerDeps={key:e.key,enabled:()=>!!poyoCanaryEnvironment(),rpc:async(name,args)=>{const r=await e.e.db.rpc(name,args);return {data:r.data,error:r.error};},prepareDelivery:(id,url)=>preparePoyoMagiDelivery(id,url,e.origins,ffmpeg,store)};
 return j.state==="running"?poyoCanaryPoll(user,e.job,d):poyoCanarySubmit(user,e.job,j.plan_hash,d);
}
async function poyoReadDelivery(e:PoyoEnv,user:string){
 check(e,user);const j=await stageJob(e.e,user,e.job);
 if(!j||j.tariff_version!==tariff||j.state!=="ready"||j.spent_credits!==j.total_credits)throw Error("video_not_ready");
 const r=await e.e.db.from("central_poyo_runs").select("proof").eq("job_id",e.job).eq("user_id",user).eq("ordinal",0).eq("state","ready").single();
 if(r.error||!r.data?.proof)throw Error("video_not_ready");
 const {audioVerified,providerCredits,...proof}=r.data.proof;
 if(audioVerified!==true||providerCredits!==64)throw Error("receipt_invalid");
 const store=await centralVideoPrivateStore(e.e.db,50_000_000);
 const bytes=await readPrivateVideoDelivery({owner:user,job:e.job,ordinal:0},proof,store.read);
 return {bytes,proof,store};
}
export async function poyoDownload(e:PoyoEnv,user:string,download:boolean){
 const {proof,store}=await poyoReadDelivery(e,user);
 return store.sign(proof.path,download);
}
export async function poyoContinuityFrame(e:PoyoEnv,user:string){
 const {bytes,proof}=await poyoReadDelivery(e,user);
 return extractContinuityFrame(bytes,assertPoyoFfmpegAvailable(),proof.durationSeconds);
}

 // Recovery is explicitly requested by the authenticated owner. Never submits a job.
export async function poyoRecoverDelivery(e:PoyoEnv,user:string){
 check(e,user);
 const j=await stageJob(e.e,user,e.job);
 if(!j||j.category!=="video"||j.tariff_version!==tariff)throw Error("wrong_job");
 if(j.state==="ready")return {state:"ready"};
 if(j.state!=="reconcile_required"||j.spent_credits!==0)throw Error("recovery_not_available");
 const r=await e.e.db.from("central_poyo_runs").select("task_id,state,proof").eq("job_id",e.job).eq("user_id",user).eq("ordinal",0).single();
 if(r.error||r.data?.state!=="review"||!r.data.task_id||r.data.proof!==null)throw Error("recovery_not_available");
 const result=await pollPoyoMagi(r.data.task_id,e.key,64);
 if(result.state!=="output")return {state:"review"};
 const ffmpeg=assertPoyoFfmpegAvailable(),store=await centralVideoPrivateStore(e.e.db,50_000_000);
 const proof=await preparePoyoMagiDelivery({owner:user,job:e.job,ordinal:0},result.url,e.origins,ffmpeg,store);
 const done=await e.e.db.rpc("central_poyo_recover_verified",{p_user:user,p_job:e.job,p_task:r.data.task_id,p_proof:{...proof,providerCredits:result.providerCredits}});
 if(done.error)throw Error("recovery_settlement_unconfirmed");
 return done.data;
}
