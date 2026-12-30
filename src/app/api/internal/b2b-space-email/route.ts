import {centralWorkerAllowed} from "@/lib/b2b-central-scheduler";
import {timingSafeEqual} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
import {uuid,validSpaceMail,readSpaceSuppressions,spaceProviderConsent,sendSpaceMail} from "@/lib/b2b-space-dispatch";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=60;
export async function GET(req:Request){
 const secret=process.env.CRON_SECRET?.trim(),actual=req.headers.get("authorization")??"",want="Bearer "+secret;
 if(!secret||secret.length<24||Buffer.byteLength(want)!==Buffer.byteLength(actual)||!timingSafeEqual(Buffer.from(want),Buffer.from(actual)))return Response.json({ok:false},{status:401});
 if(process.env.VERCEL_ENV!=="production"||!["https://www.crelavo.com","https://crelavo.com"].includes(new URL(req.url).origin))return Response.json({ok:false},{status:403});
 try{if(!await centralWorkerAllowed(req))return Response.json({skipped:"central_scheduler_required"});}
 catch{return Response.json({ok:false},{status:503});}
 if(process.env.B2B_SPACE_EMAIL_ENABLED!=="true")return Response.json({skipped:"disabled"});
 const readKey=process.env.RESEND_SPACE_READ_API_KEY?.trim(),sendKey=process.env.RESEND_SPACE_SEND_API_KEY?.trim(),topic=process.env.RESEND_SPACE_TOPIC_ID?.trim(),from=process.env.B2B_SPACE_FROM?.trim();
 if(!readKey||!sendKey||!uuid(topic)||from!=="space@crelavo.com")return Response.json({ok:false},{status:503});
 const db=supabaseAdmin();
 try{
  const ready=await db.rpc("b2b_space_dispatch_ready");
  if(ready.error)throw ready.error;
  if(ready.data!==true)return Response.json({skipped:"database_disabled"});
  const shared=process.env.B2B_SHARED_CAPACITY_ENABLED==="true";
  if(shared){const gate=await db.rpc("b2b_growth_worker_ready");if(gate.error)throw gate.error;if(gate.data!==true)return Response.json({skipped:"shared_database_disabled"});}
  const excluded=await readSpaceSuppressions(readKey);
  const deadline=Date.now()+42000;
  let accepted=0,failed=0,blocked=0;
  for(let i=0;i<(shared?3:1)&&Date.now()<deadline-15000;i++){
  const claimed=await db.rpc(shared?"claim_b2b_growth_space":"claim_b2b_space_email");
  if(claimed.error||!Array.isArray(claimed.data)||claimed.data.length>1)throw Error("Claim unavailable");
  if(!claimed.data.length)break;
  const job=claimed.data[0].job;
  if(!uuid(job))throw Error("Invalid reservation");
  let state="blocked",providerId:string|null=null,stop=false;
  try{
   const read=await db.rpc("read_b2b_space_email",{job_id:job});
   const m=read.data?.[0];
   if(!read.error&&validSpaceMail(m)&&!excluded.has(m.recipient)&&await spaceProviderConsent(m.recipient,topic,readKey)){
    const fresh=await db.rpc("read_b2b_space_email",{job_id:job});
    const f=fresh.data?.[0];
    const gate=shared?await db.rpc("b2b_growth_worker_ready"):{data:true,error:null};
    if(!gate.error&&gate.data===true&&Date.now()<deadline-5000&&!fresh.error&&validSpaceMail(f)&&f.recipient===m.recipient&&f.token===m.token&&f.mail_subject===m.mail_subject&&f.mail_body===m.mail_body){
     state="failed";
     providerId=await sendSpaceMail(job,f,from,sendKey);
     if(providerId)state="accepted";
    }
   }
  }catch{stop=true;/* No retry; any ambiguous send keeps its reservation. */}
  const saved=await db.from("b2b_space_campaign_queue").update({state,provider_id:providerId,accepted_at:providerId?new Date().toISOString():null}).eq("id",job).eq("state","reserved").select("id").single();
  if(saved.error)throw saved.error;
  if(state==="accepted")accepted++;else if(state==="failed")failed++;else blocked++;
  if(!shared)return Response.json({state},{status:state==="failed"?502:200});
  if(stop)return Response.json({ok:false,accepted,failed,blocked},{status:503});
  if(state==="failed")break;
  }
  return Response.json({accepted,failed,blocked},{status:failed?502:200});
 }catch{return Response.json({ok:false},{status:503});}
}
