import {centralWorkerAllowed} from "@/lib/b2b-central-scheduler";
import {supabaseAdmin} from "@/lib/supabase";
import {optionalProviderEnv} from "@/lib/providers/env";
import {optionalEnv} from "@/lib/providers/env";
import {businessInboxAddress,businessInboxId,mailbox,validInboxId} from "@/lib/b2b-inbox";
import {setTimeout as delay} from "node:timers/promises";
import {uuid,validSpaceMail,readSpaceSuppressions,spaceProviderConsent} from "@/lib/b2b-space-dispatch";
import {timingSafeEqual} from "node:crypto";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=60;
async function replyExclusions(key:string){
 const skip=new Set<string>();
 for(const folder of ["inbox","archive","sent"]){
   const response=await fetch("https://api.resend.com/inboxes/"+businessInboxId+"/threads?limit=40&folders="+folder,{headers:{Authorization:"Bearer "+key},cache:"no-store",signal:AbortSignal.timeout(3500)});
   if(!response.ok)throw Error("Inbox unavailable");
   const r=await response.json();
   if(r.has_more!==false||!Array.isArray(r.data))throw Error("Incomplete history");
   for(const thread of r.data){
     const from=mailbox(thread.from);
     if(!from)throw Error("Unknown sender");
     if(from!==businessInboxAddress)skip.add(from);
     else if(folder!=="sent"||thread.email_count!==1){
       if(!Array.isArray(thread.to)||!thread.to.length)throw Error("Unknown recipients");
       for(const to of thread.to){const address=mailbox(to);if(!address)throw Error("Unknown recipient");skip.add(address)}
     }
   }
   await delay(550);
 }
 return skip;
}
async function delivered(id:string,email:string,key:string){
 if(!validInboxId(id))return false;
 const response=await fetch("https://api.resend.com/emails/"+id,{headers:{Authorization:"Bearer "+key},cache:"no-store",signal:AbortSignal.timeout(3500)});
 if(!response.ok)return false;
 const r=await response.json();
 return r.id===id&&r.last_event==="delivered"&&Array.isArray(r.to)&&r.to.length===1&&mailbox(r.to[0])===email;
}
export async function GET(req:Request){
 const secret=process.env.CRON_SECRET?.trim(),actual=req.headers.get("authorization")??"",want="Bearer "+secret;
 if(!secret||secret.length<24||Buffer.byteLength(want)!==Buffer.byteLength(actual)||!timingSafeEqual(Buffer.from(want),Buffer.from(actual)))return Response.json({ok:false},{status:401});
 const origins=new Set(["https://www.crelavo.com","https://crelavo.com"]);for(const host of [process.env.VERCEL_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL])if(host&&/^[a-z0-9.-]+\.vercel\.app$/i.test(host))origins.add("https://"+host.toLowerCase());
 if(process.env.VERCEL_ENV!=="production"||!origins.has(new URL(req.url).origin))return Response.json({ok:false},{status:403});
 try{if(!await centralWorkerAllowed(req))return Response.json({skipped:"central_scheduler_required"});}
 catch{return Response.json({ok:false},{status:503});}
 if(process.env.B2B_EMAIL_ENABLED!=="true")return Response.json({skipped:"disabled"});
 const key=optionalProviderEnv("resend");
 if(!key)return Response.json({ok:false},{status:503});
 let accepted=0,failed=0,blocked=0;
 try{
   const db=supabaseAdmin();
   let excluded:Promise<Set<string>|null>|undefined;
   const shared=process.env.B2B_SHARED_CAPACITY_ENABLED==="true";
   const readKey=process.env.RESEND_B2B_READ_API_KEY?.trim(),topic=process.env.RESEND_BUSINESS_TOPIC_ID?.trim();
   let suppression:Set<string>|null=null;
   if(shared){
     const ready=await db.rpc("b2b_growth_worker_ready");
     if(ready.error)throw ready.error;
     if(ready.data!==true)return Response.json({skipped:"shared_database_disabled"});
     if(!readKey||!uuid(topic))return Response.json({ok:false},{status:503});
     suppression=await readSpaceSuppressions(readKey);
   }
   const reminders=await db.rpc("prepare_b2b_reminders");
   if(reminders.error)throw reminders.error;
   const batch=shared?await db.rpc("claim_b2b_growth_business",{p_limit:10}):await db.rpc("claim_b2b_email");
   if(batch.error)throw batch.error;
   if(shared&&(!Array.isArray(batch.data)||batch.data.length>10||batch.data.some((j:any)=>!uuid(j?.job))||new Set(batch.data.map((j:any)=>j.job)).size!==batch.data.length))throw Error("Invalid batch");
   const deadline=Date.now()+42000;
   for(const {job} of batch.data){
     // Recheck consent, CRM suppression and local time immediately before dispatch.
     const current=await db.rpc("read_b2b_email",{job_id:job});
     if(current.error)throw current.error;
     let mail=current.data[0],sharedGate:string|null=null;
     if(mail){
       const gate=await db.rpc("b2b_reminder_gate",{p_job:job});
       if(gate.error||!gate.data)mail=null;
       else {sharedGate=gate.data;}
       if(mail&&gate.data!=="original"){
         excluded??=replyExclusions(optionalEnv("RESEND_B2B_INBOX_API_KEY")||key).catch(()=>null);
         const skip=await excluded;
         if(!skip||skip.has(mail.recipient)||!await delivered(gate.data,mail.recipient,key).catch(()=>false))mail=null;
         else{
           await delay(550);
           const fresh=await db.rpc("read_b2b_email",{job_id:job});
           const check=await db.rpc("b2b_reminder_gate",{p_job:job});
           if(fresh.error||check.error||check.data!==gate.data||fresh.data?.[0]?.recipient!==mail.recipient)mail=null;
           else mail=fresh.data[0];
         }
       }
     }
     if(shared&&mail){
       if(!validSpaceMail(mail)||!suppression||suppression.has(mail.recipient)||!readKey||!uuid(topic)||!await spaceProviderConsent(mail.recipient,topic,readKey))mail=null;
       else{
         const ready=await db.rpc("b2b_growth_worker_ready");
         const fresh=await db.rpc("read_b2b_email",{job_id:job});
         const gate=await db.rpc("b2b_reminder_gate",{p_job:job});
         const f=fresh.data?.[0];
         if(ready.error||ready.data!==true||fresh.error||gate.error||!gate.data||gate.data!==sharedGate||!validSpaceMail(f)||f.recipient!==mail.recipient||f.token!==mail.token||f.mail_subject!==mail.mail_subject||f.mail_body!==mail.mail_body)mail=null;
         else mail=f;
       }
     }
     let providerId:string|null=null;
     if(mail && Date.now()<deadline){
       const url="https://www.crelavo.com/api/b2b/unsubscribe?token="+mail.token;
       try{
         const response=await fetch("https://api.resend.com/emails",{
           method:"POST",signal:AbortSignal.timeout(5000),
           headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"b2b-"+job},
           body:JSON.stringify({from:businessInboxAddress,to:[mail.recipient],subject:mail.mail_subject,
             text:mail.mail_body+"\n\nCrelavo · Unsubscribe / Abonelikten çık: "+url,
             headers:{"List-Unsubscribe":"<"+url+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"}})
         });
         if(response.ok){const id=(await response.json()).id;providerId=shared?(uuid(id)?id:null):id??null;}
       }catch{/* An ambiguous result consumes its slot and is never automatically resent. */}
       await delay(600);
     }
     const state=!mail?"blocked":providerId?"accepted":"failed";
     const saved=await db.from("b2b_email_queue").update({state,provider_id:providerId,accepted_at:providerId?new Date().toISOString():null}).eq("id",job).eq("state","reserved").select("id").single();
     if(saved.error)throw saved.error;
     if(!mail)blocked++;else if(providerId)accepted++;else failed++;
     if(shared&&state==="failed")break;
   }
   return Response.json({accepted,failed,blocked},{status:failed?502:200});
 }catch{return Response.json({ok:false,accepted,failed,blocked},{status:503});}
}
