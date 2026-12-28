import {checkCentralDatabase} from "@/lib/studio-agent/central-database-readiness";
import {serverSceneTick} from "@/lib/studio-agent/server-scene-worker";
import {timingSafeEqual} from "node:crypto";
import {after} from "next/server";
import {recordNativeGscSnapshot} from "@/lib/native-gsc-report";
import {recordWhopHistoricalEvidence} from "@/lib/studio-agent/whop-historical-evidence";
import {runwayTaggedAcceptance} from "@/lib/studio-agent/runway-tagged-acceptance";
import {runwayCustomerTick} from "@/lib/studio-agent/runway-customer";
import {wanCustomerTick} from "@/lib/studio-agent/wan-customer";
import {runwayOnceAcceptance} from "@/lib/studio-agent/runway-once-acceptance";
import {recordStudioProviderReadiness} from "@/lib/studio-agent/provider-runtime-readiness";
import {recordMagi2Readiness} from "@/lib/studio-agent/magi2-runtime-readiness";
import {videoLiveTick} from "@/lib/studio-agent/video-live-worker";
import {fluxCustomerTick,recordFluxAcceptanceEvidence} from "@/lib/studio-agent/flux-customer";
import {musicCustomerTick,recordMusicAcceptanceEvidence} from "@/lib/studio-agent/music-customer";
import {spokenCustomerTick,recordSpokenAcceptanceEvidence} from "@/lib/studio-agent/spoken-customer";
import {tickVideoLanes} from "@/lib/studio-agent/video-lane-scheduler";
import {customerVideoWorkerEnabled} from "@/lib/studio-agent/customer-video-config";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=120;
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
// Scheduled production worker. Missing runtime configuration never triggers a paid call.
export async function GET(request:Request){
 const actual=request.headers.get("authorization")??"";
 const authorized=[process.env.CRON_SECRET,process.env.CRELAVO_VIDEO_CUSTOMER_WORKER_SECRET].some(value=>{const secret=value?.trim();if(!secret||secret.length<24)return false;const wanted="Bearer "+secret;return Buffer.byteLength(actual)===Buffer.byteLength(wanted)&&timingSafeEqual(Buffer.from(actual),Buffer.from(wanted));});
 if(!authorized)return reply({ok:false},401);
 const origins=new Set(["https://www.crelavo.com","https://crelavo.com"]);
 // Vercel native cron may use the production deployment hostname, not the custom domain.
 // Trust only exact runtime-provided hostnames, never arbitrary *.vercel.app or request headers.
 for(const host of [process.env.VERCEL_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL]){
  if(host&&/^[a-z0-9.-]+\.vercel\.app$/i.test(host))origins.add("https://"+host.toLowerCase());
 }
 if(process.env.VERCEL_ENV!=="production"||!origins.has(new URL(request.url).origin))return reply({ok:false,state:"disabled"},403);
 const database=await checkCentralDatabase();
 if(!database.ok){console.warn("central_database_unavailable",database.reason);return reply({ok:false,state:"database_unavailable",reason:database.reason,processed:0,paidDispatch:false},503);}
 // Only the native authenticated cron can schedule a read-only snapshot. Never block the production queue.
 const cron=process.env.CRON_SECRET?.trim();
 if(cron&&cron.length>=24&&actual==="Bearer "+cron&&process.env.GA4_SERVICE_ACCOUNT_JSON){try{after(async()=>{try{await recordNativeGscSnapshot();}catch{console.warn("native_gsc_snapshot_unconfirmed");}});}catch{console.warn("native_gsc_schedule_unavailable");}}
 if(cron&&cron.length>=24&&actual==="Bearer "+cron){try{after(async()=>{try{await recordStudioProviderReadiness()}catch{console.warn("studio_provider_readiness_unconfirmed")}})}catch{console.warn("studio_provider_readiness_schedule_unavailable")}}
 if(cron&&cron.length>=24&&actual==="Bearer "+cron&&process.env.CRELAVO_FLUX_ACCEPTANCE_REQUEST_ID){try{after(async()=>{try{await recordFluxAcceptanceEvidence()}catch{console.warn("flux_provider_acceptance_unconfirmed")}})}catch{console.warn("flux_acceptance_schedule_unavailable")}}
 if(cron&&cron.length>=24&&actual==="Bearer "+cron&&process.env.CRELAVO_MUSIC_ACCEPTANCE_REQUEST_ID){try{after(async()=>{try{await recordMusicAcceptanceEvidence()}catch{console.warn("music_provider_acceptance_unconfirmed")}})}catch{console.warn("music_acceptance_schedule_unavailable")}}
 if(cron&&cron.length>=24&&actual==="Bearer "+cron&&["SPEECH","VOICECLONE","AVATAR"].some(k=>process.env["CRELAVO_"+k+"_ACCEPTANCE_REQUEST_ID"])){try{after(async()=>{try{await recordSpokenAcceptanceEvidence()}catch{console.warn("spoken_acceptance_unconfirmed")}})}catch{console.warn("spoken_acceptance_schedule_unavailable")}}
 try{await recordMagi2Readiness();}catch{console.warn("magi2_readiness_write_unconfirmed");}
 try{await recordWhopHistoricalEvidence();}catch{console.warn("whop_historical_audit_unconfirmed");}
 // The shared scheduler switch is independent of any one provider's credentials.
 if(process.env.CRELAVO_VIDEO_CUSTOMER_WORKER_ENABLED!=="1"||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!=="https://yahegfagwxvixjnybkaw.supabase.co"||process.env.STUDIO_AGENT_ISOLATED_PREVIEW==="true")return reply({ok:true,state:"disabled",processed:0});
 try{const state=await serverSceneTick();if(state!=="disabled"&&state!=="idle")console.info("studio_server_scene_batch",state)}catch{console.warn("studio_server_scene_batch_unconfirmed")}
 const magiEnabled=customerVideoWorkerEnabled();
 const tick=await tickVideoLanes({
  magi:async()=>magiEnabled?videoLiveTick({customer:true}):{state:"disabled",processed:0},
  wan:async()=>{const state=await wanCustomerTick();return {state,processed:["idle","disabled","review_required","admission_disabled","price_review","billing_pending","charged_failure_review","billing_review"].includes(state)?0:1}},
  music:async()=>{const state=await musicCustomerTick();return {state,processed:["idle","disabled","review_required","admission_disabled","price_review","billing_pending","charged_failure_review","billing_review"].includes(state)?0:1}},
  spoken:async()=>{const state=await spokenCustomerTick();return {state,processed:["idle","disabled","review_required","admission_disabled","price_review","billing_pending","charged_failure_review","billing_review"].includes(state)?0:1}},
  flux:async()=>{const state=await fluxCustomerTick();return {state,processed:["idle","disabled","review_required","admission_disabled","price_review","billing_pending","charged_failure_review","billing_review"].includes(state)?0:1}},
  runway:async()=>{const state=await runwayCustomerTick();return {state,processed:["idle","disabled","review_required","admission_disabled","billing_pending","terminal_cost_review","provider_capacity_review","reference_admission_disabled","pilot_approval_required"].includes(state)?0:1}}
 });
 console.info("central_video_worker_tick",tick.active??"idle",tick.state,tick.processed);
 if(!tick.ok)return reply({ok:false,state:tick.state,lane:tick.active},503);
 // Legacy owner-only acceptance may run only when all customer lanes are idle.
 if(!tick.active&&magiEnabled){
  try{const state=await runwayOnceAcceptance();if(state!=="disabled"&&state!=="inactive")return reply({ok:true,state,processed:1,lane:"runway_once"});}
  catch{console.warn("runway_once_unconfirmed");return reply({ok:false,state:"runway_once_unconfirmed"},503);}
  try{const state=await runwayTaggedAcceptance();if(state!=="inactive"&&state!=="disabled")return reply({ok:true,state,processed:1,lane:"runway_tagged"});}
  catch{console.warn("runway_tagged_acceptance_unconfirmed");return reply({ok:false,state:"runway_tagged_unconfirmed"},503);}
 }
 return reply({ok:true,state:tick.state,processed:tick.processed,lane:tick.active,secondary:{music:tick.lanes.music?.state??"not_checked",flux:tick.lanes.flux?.state??"not_checked",wan:tick.lanes.wan?.state??"not_checked",runway:tick.lanes.runway?.state??"not_checked"}});
}
