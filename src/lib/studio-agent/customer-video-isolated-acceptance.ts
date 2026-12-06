import {createClient} from "@supabase/supabase-js";
import {randomBytes} from "node:crypto";
import {centralVideoQuote} from "./central-video-policy";
import {prepareStudioVideoAttempt} from "./studio-video-attempt";
import {customerVideoTariff} from "./customer-video-config";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const tag="magi2-two-customer-v1";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isolatedCustomerVideoEnvironment(env:Record<string,string|undefined>=process.env){
 if(env.VERCEL_ENV==="production"||env.RAILWAY_ENVIRONMENT_NAME!=="staging"||env.MODEL_MEDIA_TEST_DATABASE_URL!==origin||env.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==origin||env.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE!=="1"||!env.MODEL_MEDIA_TEST_SERVICE_KEY?.trim())return null;
 const host=env.STUDIO_VIDEO_TEST_POYO_RESULT_HOST??"";
 return {db:createClient(origin,env.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}}),key:env.STUDIO_VIDEO_TEST_POYO_KEY?.trim()??"",host:/^([a-z0-9-]+\.)+[a-z0-9-]+$/.test(host)?host:""};
}
type Db=NonNullable<ReturnType<typeof isolatedCustomerVideoEnvironment>>["db"];
type Slot={slot:number;reservation_id:string;user_id:string|null;dispatch_approved:boolean};
export async function readIsolatedCustomerSlots(db:Db):Promise<Slot[]>{
 const r=await db.from("studio_video_isolated_acceptance_slots").select("slot,reservation_id,user_id,dispatch_approved").order("slot");
 if(r.error||r.data?.length!==2||r.data.some((s,i)=>s.slot!==i+1||!uuid.test(s.reservation_id)||(s.user_id!==null&&!uuid.test(s.user_id))||typeof s.dispatch_approved!=="boolean")||r.data[0].reservation_id===r.data[1].reservation_id||(r.data[0].user_id&&r.data[0].user_id===r.data[1].user_id))throw Error("isolated_slots_unverified");
 return r.data;
}
function email(slot:number){return "magi2-customer-acceptance-"+slot+"@example.com"}
function verifiedFixture(u:{id:string;email?:string;email_confirmed_at?:string;app_metadata?:Record<string,unknown>},s:Slot){return u.id===s.user_id&&u.email===email(s.slot)&&!!u.email_confirmed_at&&u.app_metadata?.crelavo_fixture===tag&&u.app_metadata?.fixture_slot===s.slot}
export async function prepareIsolatedCustomerVideo(){
 const e=isolatedCustomerVideoEnvironment();if(!e)throw Error("isolated_environment_required");
 const db=e.db,slots=await readIsolatedCustomerSlots(db);
 const policy=await db.from("studio_video_customer_policy").select("enabled").eq("singleton",true).single();
 const tariff=await db.from("studio_video_live_tariffs").select("enabled").eq("version",customerVideoTariff).single();
 if(policy.error||tariff.error||policy.data.enabled||tariff.data.enabled||slots.some(s=>s.dispatch_approved))throw Error("prepare_requires_closed_gates");
 for(const s of slots){
  const listed=await db.auth.admin.listUsers({page:1,perPage:100});
  if(listed.error||listed.data.users.length>=100)throw Error("isolated_fixture_lookup_unconfirmed");
  let user=listed.data.users.find(u=>u.email===email(s.slot));
  if(!user){
   if(s.user_id)throw Error("fixture_missing");
   const made=await db.auth.admin.createUser({email:email(s.slot),password:randomBytes(32).toString("base64url"),email_confirm:true,app_metadata:{crelavo_fixture:tag,fixture_slot:s.slot},user_metadata:{full_name:"Isolated MAGI-2 acceptance "+s.slot}});
   if(made.error||!made.data.user)throw Error("fixture_creation_unconfirmed");
   user=made.data.user;
  }
  if((s.user_id&&s.user_id!==user.id)||!verifiedFixture(user,{...s,user_id:user.id}))throw Error("fixture_identity_unverified");
  if(!s.user_id){const bind=await db.from("studio_video_isolated_acceptance_slots").update({user_id:user.id}).eq("slot",s.slot).is("user_id",null).select("user_id").single();if(bind.error||bind.data.user_id!==user.id)throw Error("fixture_bind_unconfirmed");}
  const existing=await db.from("studio_video_live_reservations").select("id").eq("user_id",user.id).limit(1);
  if(existing.error||existing.data?.length)throw Error("fixture_already_used");
  // The isolated project has no production signup-profile trigger; bind only the tagged fixture.
  const profile=await db.from("profiles").select("id,email,role").eq("id",user.id).maybeSingle();
  if(profile.error)throw Error("fixture_profile_read_unconfirmed");
  if(profile.data&&(profile.data.email!==email(s.slot)||profile.data.role!=="user"))throw Error("fixture_profile_conflict");
  if(!profile.data){const made=await db.from("profiles").insert({id:user.id,email:email(s.slot),role:"user",full_name:"Isolated MAGI-2 acceptance "+s.slot});if(made.error)throw Error("fixture_profile_create_unconfirmed");}
  const w=await db.from("credit_balances").select("balance,reserved,bonus_credits,rolled_over_credits,current_subscription_credits,topup_credits").eq("user_id",user.id).maybeSingle();
  if(w.error)throw Error("fixture_wallet_unconfirmed");
  if(w.data&&(w.data.reserved!==0||w.data.rolled_over_credits!==0||w.data.current_subscription_credits!==0||w.data.topup_credits!==0||![0,600].includes(w.data.balance)||w.data.bonus_credits!==w.data.balance))throw Error("fixture_wallet_unexpected");
  if(!w.data||w.data.balance===0){const seed=await db.from("credit_balances").upsert({user_id:user.id,balance:600,bonus_credits:600,reserved:0},{onConflict:"user_id"});if(seed.error)throw Error("fixture_wallet_seed_unconfirmed");}
 }
 return {state:"prepared",accounts:2,creditsPerAccount:600,paidDispatch:false};
}
export async function queueNextIsolatedCustomerVideo(){
 const e=isolatedCustomerVideoEnvironment();if(!e||process.env.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE_PAID!=="two-magi2-4s"||!e.key||!e.host)throw Error("isolated_paid_environment_required");
 const db=e.db,slots=await readIsolatedCustomerSlots(db);
 if(slots.some(s=>!s.user_id||!s.dispatch_approved))throw Error("isolated_approval_required");
 const [policy,tariff]=await Promise.all([db.from("studio_video_customer_policy").select("enabled,max_daily_micro_usd,max_inflight").eq("singleton",true).single(),db.from("studio_video_live_tariffs").select("enabled,credits,max_micro_usd").eq("version",customerVideoTariff).single()]);
 if(policy.error||tariff.error||policy.data.enabled!==true||policy.data.max_daily_micro_usd!==640000||policy.data.max_inflight!==1||tariff.data.enabled!==true||tariff.data.credits!==600||tariff.data.max_micro_usd!==320000)throw Error("isolated_budget_unverified");
 const rows=await db.from("studio_video_live_reservations").select("id,user_id,state,tariff_version").eq("tariff_version",customerVideoTariff);
 if(rows.error||rows.data?.some(r=>!slots.some(s=>s.reservation_id===r.id&&s.user_id===r.user_id)))throw Error("isolated_unexpected_job");
 if(rows.data?.some(r=>r.state==="reserved"||r.state==="reconcile_required"))return {state:"existing_job",queued:false};
 const s=slots.find(s=>!rows.data?.some(r=>r.id===s.reservation_id));
 if(!s)return {state:"complete",queued:false};
 const owner=s.user_id!,auth=await db.auth.admin.getUserById(owner);
 if(auth.error||!auth.data.user||!verifiedFixture(auth.data.user,s))throw Error("isolated_fixture_unverified");
 const quote={modelId:"magi-2",packId:"controlled_1080p_video_test",duration:4,aspect:"16:9",prompt:s.slot===1?"A blue ceramic vase on a white studio pedestal, slow gentle camera movement, soft ambient audio.":"A red ceramic cup on a neutral studio pedestal, gentle light movement, soft ambient audio."};
 const q=centralVideoQuote(quote,owner,600);
 const a=prepareStudioVideoAttempt({id:s.reservation_id,user_id:owner,quote_hash:q.planHash,pack_id:q.packId,credits:q.packageCredits,duration:4,aspect:"16:9",prompt:quote.prompt,estimated_micro_usd:q.providerCostMicroUSD,state:"reserved"});
 const r=await db.rpc("studio_video_live_enqueue",{p_user:owner,p_id:s.reservation_id,p_quote:q.planHash,p_tariff:customerVideoTariff,p_pack:q.packId,p_duration:4,p_aspect:"16:9",p_prompt:quote.prompt,p_request:a.requestHash});
 if(r.error||r.data?.state!=="reserved")throw Error("isolated_enqueue_unconfirmed");
 return {state:"queued",slot:s.slot,queued:true};
}
