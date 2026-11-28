import {timingSafeEqual} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
import {centralWebsiteAdapterEnabled} from "@/lib/studio-agent/production-adapter";
import {websitePaidProductionEnabled,executePaidWebsiteProduction} from "@/lib/assistant-work/website-paid-production";
import {websitePaidQueueEnabled,runWebsitePaidQueueOnce} from "@/lib/studio-agent/website-paid-queue";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=120;
export async function GET(request:Request){
 const secret=process.env.CRON_SECRET?.trim(),actual=request.headers.get("authorization")??"",wanted="Bearer "+secret;
 if(!secret||Buffer.byteLength(actual)!==Buffer.byteLength(wanted)||!timingSafeEqual(Buffer.from(actual),Buffer.from(wanted)))return Response.json({ok:false},{status:401});
 if(!websitePaidQueueEnabled()||!centralWebsiteAdapterEnabled()||!websitePaidProductionEnabled())return Response.json({ok:true,state:"disabled"});
 try{
 const db=supabaseAdmin(),stamp=new Date().toISOString();
 const result=await runWebsitePaidQueueOnce({
  loadNext:async()=>{const {data,error}=await db.from("website_paid_jobs").select("production_id,user_id,plan_hash,credits,state,expires_at,updated_at").in("state",["queued","waiting_credits"]).lte("next_check_at",stamp).order("next_check_at",{ascending:true}).order("production_id",{ascending:true}).limit(1).maybeSingle();if(error)throw Error("queue_storage");return data;},
  claim:async j=>{const {data,error}=await db.from("website_paid_jobs").update({state:"claimed",updated_at:stamp}).eq("production_id",j.production_id).eq("user_id",j.user_id).eq("plan_hash",j.plan_hash).eq("state",j.state).eq("updated_at",j.updated_at).select("production_id").maybeSingle();if(error)throw Error("queue_claim");return !!data;},
  finish:async(j,state)=>{const {data,error}=await db.from("website_paid_jobs").update({state,updated_at:new Date().toISOString(),next_check_at:new Date(Date.now()+60000).toISOString()}).eq("production_id",j.production_id).eq("user_id",j.user_id).eq("plan_hash",j.plan_hash).eq("state","claimed").eq("updated_at",stamp).select("production_id").maybeSingle();if(error)throw Error("queue_finish");return !!data;},
  execute:(raw,user)=>executePaidWebsiteProduction(raw,user,{updatedAt:stamp})
 });
 return Response.json({ok:true,...result},{headers:{"Cache-Control":"no-store"}});
 }catch{return Response.json({ok:false,code:"website_queue_unconfirmed"},{status:503,headers:{"Cache-Control":"no-store"}});}
}
