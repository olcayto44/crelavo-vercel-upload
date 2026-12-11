import {timingSafeEqual} from "node:crypto";
import {after} from "next/server";
import {recordNativeGscSnapshot} from "@/lib/native-gsc-report";
import {recordWhopHistoricalEvidence} from "@/lib/studio-agent/whop-historical-evidence";
import {runwayTaggedAcceptance} from "@/lib/studio-agent/runway-tagged-acceptance";
import {runwayCustomerTick} from "@/lib/studio-agent/runway-customer";
import {wanCustomerTick} from "@/lib/studio-agent/wan-customer";
import {runwayOnceAcceptance} from "@/lib/studio-agent/runway-once-acceptance";
import {recordMagi2Readiness} from "@/lib/studio-agent/magi2-runtime-readiness";
import {videoLiveTick} from "@/lib/studio-agent/video-live-worker";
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
 // Only the native authenticated cron can schedule a read-only snapshot. Never block the production queue.
 const cron=process.env.CRON_SECRET?.trim();
 if(cron&&cron.length>=24&&actual==="Bearer "+cron&&process.env.GA4_SERVICE_ACCOUNT_JSON){try{after(async()=>{try{await recordNativeGscSnapshot();}catch{console.warn("native_gsc_snapshot_unconfirmed");}});}catch{console.warn("native_gsc_schedule_unavailable");}}
 try{await recordMagi2Readiness();}catch{console.warn("magi2_readiness_write_unconfirmed");}
 try{await recordWhopHistoricalEvidence();}catch{console.warn("whop_historical_audit_unconfirmed");}
 if(!customerVideoWorkerEnabled()){console.info("magi2_customer_worker_disabled");return reply({ok:true,state:"disabled",processed:0});}
 try{const result=await videoLiveTick({customer:true});console.info("magi2_customer_worker_tick",result.state,result.processed);if(result.processed===0){try{const state=await runwayOnceAcceptance();if(state!=="disabled"&&state!=="inactive")console.info("runway_once_acceptance",state);}catch{console.warn("runway_once_unconfirmed");}try{const state=await wanCustomerTick();if(state!=="idle"&&state!=="disabled")console.info("wan_customer_tick",state);else{const runway=await runwayCustomerTick();if(runway!=="idle"&&runway!=="disabled")console.info("runway_customer_tick",runway);else{const pilot=await runwayTaggedAcceptance();if(pilot!=="inactive"&&pilot!=="disabled")console.info("runway_tagged_acceptance",pilot);}}}catch{console.warn("secondary_video_worker_unconfirmed");}}return reply({ok:true,...result});}catch{console.warn("magi2_customer_worker_unconfirmed");return reply({ok:false,state:"customer_worker_unconfirmed"},503)}
}
