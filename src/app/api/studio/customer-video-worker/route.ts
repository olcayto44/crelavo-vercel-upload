import {timingSafeEqual} from "node:crypto";
import {videoLiveTick} from "@/lib/studio-agent/video-live-worker";
import {customerVideoWorkerEnabled} from "@/lib/studio-agent/customer-video-config";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=120;
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
// Dedicated worker entrypoint. Not scheduled until customer tariff and release acceptance.
export async function GET(request:Request){
 const secret=process.env.CRELAVO_VIDEO_CUSTOMER_WORKER_SECRET?.trim(),actual=request.headers.get("authorization")??"",wanted="Bearer "+secret;
 if(!secret||!/^[a-f0-9]{64}$/.test(secret)||Buffer.byteLength(actual)!==Buffer.byteLength(wanted)||!timingSafeEqual(Buffer.from(actual),Buffer.from(wanted)))return reply({ok:false},401);
 if(new URL(request.url).origin!=="https://www.crelavo.com"||!customerVideoWorkerEnabled())return reply({ok:false,state:"disabled"},403);
 try{return reply({ok:true,...await videoLiveTick({customer:true})})}catch{return reply({ok:false,state:"customer_worker_unconfirmed"},503)}
}
