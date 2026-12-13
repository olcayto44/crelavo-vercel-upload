import "server-only";
import {supabaseAdmin} from "@/lib/supabase";
import {capFor,observeScene,sceneCredits,storedPlan,type Scene} from "./server-scene-contract";
import {wanAdmission,wanPolicy,wanHash,wanTransition} from "./wan-customer";
import {runwayAdmission,runwayPolicy,runwayHash,runwayTransition} from "./runway-customer";
import {customerVideoUserAllowed,customerVideoTariff} from "./customer-video-config";
import {magi2RuntimeReady} from "./magi2-runtime-readiness";
import {centralVideoQuote} from "./central-video-policy";
import {prepareStudioVideoAttempt} from "./studio-video-attempt";
type DB=ReturnType<typeof supabaseAdmin>;
type Batch={id:string,user_id:string,scenes:unknown,cap_credits:number,next_index:number,state:string,updated_at:string};
export const batchTable="studio_server_scene_batches";
export function serverSceneScope(env=process.env){return env.VERCEL_ENV==="production"&&env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")==="https://yahegfagwxvixjnybkaw.supabase.co"&&env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"}
export function serverSceneEnabled(env=process.env){return serverSceneScope(env)&&env.CRELAVO_VIDEO_CUSTOMER_WORKER_ENABLED==="1"&&env.CRELAVO_SERVER_SCENE_BATCH_ENABLED==="1"&&(env.CRON_SECRET?.trim().length??0)>=24}
async function change(db:DB,b:Batch,fields:Record<string,unknown>){
 const r=await db.from(batchTable).update({...fields,updated_at:new Date().toISOString()}).eq("id",b.id).eq("user_id",b.user_id).eq("state",b.state).eq("next_index",b.next_index).eq("updated_at",b.updated_at).select("*").maybeSingle();
 if(r.error)throw Error("batch_state_unconfirmed");return r.data as Batch|null;
}
async function observe(db:DB,b:Batch,s:Scene){
 const table=s.model==="magi"?"studio_video_live_reservations":s.model==="wan"?"studio_wan_customer_jobs":"studio_runway_customer_jobs";
 let q=db.from(table).select("state,credits").eq("id",s.jobId).eq("user_id",b.user_id);
 if(s.model==="magi")q=q.eq("tariff_version",customerVideoTariff);
 const r=await q.maybeSingle();if(r.error)throw Error("batch_observation_unconfirmed");
 let attempt:string|null=null;if(s.model==="magi"&&r.data){const a=await db.from("studio_video_live_attempts").select("state").eq("reservation_id",s.jobId).eq("user_id",b.user_id).maybeSingle();if(a.error)throw Error("batch_observation_unconfirmed");attempt=a.data?.state??null}
 return observeScene(r.data?.state??null,r.data?.credits??null,sceneCredits[s.model],attempt);
}
async function reserve(db:DB,owner:string,s:Scene){
 const a=await db.auth.admin.getUserById(owner);if(a.error||!a.data.user?.email_confirmed_at)throw Error("batch_account_unverified");
 const w=await db.from("credit_balances").select("balance,reserved").eq("user_id",owner).maybeSingle();
 if(w.error||!w.data||!Number.isSafeInteger(w.data.balance)||!Number.isSafeInteger(w.data.reserved)||w.data.reserved<0||w.data.balance-w.data.reserved<sceneCredits[s.model])throw Error("batch_credit_unavailable");
 if(s.model==="wan"){
  if(!wanAdmission()||!await wanPolicy(db))throw Error("batch_provider_disabled");
  return wanTransition(db,owner,s.jobId,wanHash(owner,s.prompt),"reserve",{p_prompt:s.prompt});
 }
 if(s.model==="runway"){
  if(!runwayAdmission()||!await runwayPolicy(db))throw Error("batch_provider_disabled");
  return runwayTransition(db,owner,s.jobId,runwayHash(owner,s.prompt),"reserve",{p_prompt:s.prompt});
 }
 if(!customerVideoUserAllowed(owner)||!await magi2RuntimeReady(db))throw Error("batch_provider_disabled");
 const [policy,tariff]=await Promise.all([db.from("studio_video_customer_policy").select("enabled").eq("singleton",true).maybeSingle(),db.from("studio_video_live_tariffs").select("enabled,credits,max_micro_usd,pack_id").eq("version",customerVideoTariff).maybeSingle()]);
 if(policy.error||policy.data?.enabled!==true||tariff.error||tariff.data?.enabled!==true||tariff.data.credits!==600||tariff.data.max_micro_usd!==320000||tariff.data.pack_id!=="controlled_1080p_video_test")throw Error("batch_tariff_unavailable");
 const q=centralVideoQuote({modelId:"magi-2",packId:"controlled_1080p_video_test",duration:4,aspect:s.aspect,prompt:s.prompt},owner,w.data.balance-w.data.reserved,{});
 if(q.packageCredits!==600||q.providerCostMicroUSD!==280000||q.creditCheck.ok!==true)throw Error("batch_tariff_unavailable");
 const prepared=prepareStudioVideoAttempt({id:s.jobId,user_id:owner,quote_hash:q.planHash,pack_id:q.packId,credits:600,duration:4,aspect:s.aspect,prompt:s.prompt,estimated_micro_usd:320000,state:"reserved"});
 const r=await db.rpc("studio_video_live_enqueue",{p_user:owner,p_id:s.jobId,p_quote:q.planHash,p_pack:q.packId,p_aspect:s.aspect,p_prompt:s.prompt,p_request:prepared.requestHash,p_tariff:customerVideoTariff,p_duration:4});
 if(r.error)throw Error("batch_enqueue_unconfirmed");return r.data;
}
// One scene per tick. Existing reservation RPCs retain all wallet, provider and daily limits.
// A claimed scene is never dispatched a second time: stale claims are observed only.
export async function serverSceneTick(provided?:DB){
 if(!serverSceneEnabled())return "disabled";const db=provided??supabaseAdmin();
 const r=await db.from(batchTable).select("*").in("state",["queued","dispatching","waiting"]).order("updated_at",{ascending:true}).limit(1);
 if(r.error)throw Error("batch_queue_unavailable");const b=r.data?.[0] as Batch|undefined;if(!b)return "idle";
 const plan=storedPlan.safeParse(b.scenes);
 if(!plan.success||capFor(plan.data)!==b.cap_credits||!Number.isInteger(b.next_index)||b.next_index<0||b.next_index>=plan.data.length){await change(db,b,{state:"review",reason:"plan_unconfirmed"});return "review"}
 const scene=plan.data[b.next_index];
 if(b.state==="dispatching"&&Date.now()-Date.parse(b.updated_at)<180000)return "claim_pending";
 if(b.state==="waiting"||b.state==="dispatching"){
  const observed=await observe(db,b,scene);
  if(observed==="settled"){const n=b.next_index+1;await change(db,b,{state:n===plan.data.length?"completed":"queued",next_index:n,reason:null});return "scene_settled"}
  if(observed==="waiting"){await change(db,b,{state:"waiting",reason:null});return "waiting"}
  await change(db,b,{state:"review",reason:"check_production_history"});return "review";
 }
 if(b.state!=="queued")return "review";
 // Compare-and-swap before invoking an existing reservation. Any unknown outcome stops.
 const claimed=await change(db,b,{state:"dispatching",reason:null});if(!claimed)return "claim_lost";
 try{
  await reserve(db,b.user_id,scene);
  const result=await observe(db,claimed,scene);
  if(result==="settled"){const n=b.next_index+1;await change(db,claimed,{state:n===plan.data.length?"completed":"queued",next_index:n,reason:null});return "scene_settled"}
  await change(db,claimed,{state:result==="waiting"?"waiting":"review",reason:result==="waiting"?null:"check_production_history"});return result;
 }catch{await change(db,claimed,{state:"review",reason:"check_production_history"});return "review"}
}
