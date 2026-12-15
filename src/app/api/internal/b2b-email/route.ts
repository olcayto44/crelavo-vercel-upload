import {supabaseAdmin} from "@/lib/supabase";
import {optionalProviderEnv} from "@/lib/providers/env";
import {businessInboxAddress} from "@/lib/b2b-inbox";
import {setTimeout as delay} from "node:timers/promises";
import {timingSafeEqual} from "node:crypto";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=60;
export async function GET(req:Request){
 const secret=process.env.CRON_SECRET?.trim(),actual=req.headers.get("authorization")??"",want="Bearer "+secret;
 if(!secret||secret.length<24||Buffer.byteLength(want)!==Buffer.byteLength(actual)||!timingSafeEqual(Buffer.from(want),Buffer.from(actual)))return Response.json({ok:false},{status:401});
 const origins=new Set(["https://www.crelavo.com","https://crelavo.com"]);for(const host of [process.env.VERCEL_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL])if(host&&/^[a-z0-9.-]+\.vercel\.app$/i.test(host))origins.add("https://"+host.toLowerCase());
 if(process.env.VERCEL_ENV!=="production"||!origins.has(new URL(req.url).origin))return Response.json({ok:false},{status:403});
 if(process.env.B2B_EMAIL_ENABLED!=="true")return Response.json({skipped:"disabled"});
 const key=optionalProviderEnv("resend");
 if(!key)return Response.json({ok:false},{status:503});
 let accepted=0,failed=0,blocked=0;
 try{
   const db=supabaseAdmin();
   const batch=await db.rpc("claim_b2b_email");
   if(batch.error)throw batch.error;
   const deadline=Date.now()+42000;
   for(const {job} of batch.data){
     // Recheck consent, CRM suppression and local time immediately before dispatch.
     const current=await db.rpc("read_b2b_email",{job_id:job});
     if(current.error)throw current.error;
     const mail=current.data[0];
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
         if(response.ok)providerId=(await response.json()).id??null;
       }catch{/* An ambiguous result consumes its slot and is never automatically resent. */}
       await delay(600);
     }
     const state=!mail?"blocked":providerId?"accepted":"failed";
     const saved=await db.from("b2b_email_queue").update({state,provider_id:providerId}).eq("id",job).eq("state","reserved").select("id").single();
     if(saved.error)throw saved.error;
     if(!mail)blocked++;else if(providerId)accepted++;else failed++;
   }
   return Response.json({accepted,failed,blocked},{status:failed?502:200});
 }catch{return Response.json({ok:false,accepted,failed,blocked},{status:503});}
}
