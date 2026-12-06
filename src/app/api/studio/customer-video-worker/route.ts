import {timingSafeEqual} from "node:crypto";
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
 if(!["https://www.crelavo.com","https://crelavo.com"].includes(new URL(request.url).origin)||process.env.VERCEL_ENV!=="production")return reply({ok:false,state:"disabled"},403);
 try{await recordMagi2Readiness();}catch{console.warn("magi2_readiness_write_unconfirmed");}
 if(!customerVideoWorkerEnabled()){console.info("magi2_customer_worker_disabled");return reply({ok:true,state:"disabled",processed:0});}
 try{const result=await videoLiveTick({customer:true});console.info("magi2_customer_worker_tick",result.state,result.processed);return reply({ok:true,...result});}catch{console.warn("magi2_customer_worker_unconfirmed");return reply({ok:false,state:"customer_worker_unconfirmed"},503)}
}
