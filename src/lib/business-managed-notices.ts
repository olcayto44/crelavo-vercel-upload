import "server-only";
import {supabaseAdmin} from "@/lib/supabase";
import {managedBillingPilotEnabled,publicBusinessSalesEnabled} from "@/lib/business-managed-billing";
// Live transactional notices only for existing verified order/subscription owners.
export function managedNoticeEnabled(){return !!process.env.RESEND_API_KEY&&(publicBusinessSalesEnabled()||(managedBillingPilotEnabled()&&process.env.CRELAVO_BUSINESS_NOTICE_TEST_ENABLED==="1"&&!!process.env.CRELAVO_BUSINESS_BOUND_ACTIVATION_CANARY_ID));}
const subjects:Record<string,string>={subscription_active:"Your Crelavo Business subscription is active",subscription_review:"Your Crelavo Business subscription requires review",order_accepted:"Your creative request has been accepted",order_started:"Our team is working on your creative request",order_quality:"Your creative content is in quality review",order_delivered:"Your creative files are ready",order_cancelled:"Your creative request has been cancelled",revision_started:"Our team is working on your revision",revision_delivered:"Your revised files are ready",revision_rejected:"Your revision request has been reviewed",team_message:"You have a new message from Crelavo Business"};
export async function sendManagedNotice(id:string){
 if(!managedNoticeEnabled())return {sent:false,reason:"notice_pilot_disabled"};
 const db=supabaseAdmin();
 const pending=await db.from("business_service_notices").select("user_id").eq("id",id).eq("state","pending").maybeSingle();
 const owner=pending.data?.user_id;if(pending.error||!owner||(!publicBusinessSalesEnabled()&&owner!==process.env.CRELAVO_BUSINESS_BOUND_ACTIVATION_CANARY_ID))return {sent:false,reason:"notice_owner_unverified"};
 const u=await db.auth.admin.getUserById(owner),to=u.data.user?.email?.trim();
 if(u.error||!u.data.user?.email_confirmed_at||!to||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to))return {sent:false,reason:"recipient_unverified"};
 const claim=await db.from("business_service_notices").update({state:"sending",claimed_at:new Date().toISOString()}).eq("id",id).eq("user_id",owner).eq("state","pending").select("id,kind").maybeSingle();
 if(claim.error||!claim.data)return {sent:false,reason:"notice_not_claimed"};
 const subject=subjects[claim.data.kind];
 let providerId:string|null=null;
 try{if(!subject)throw Error("notice_template");const r=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"crelavo-business-"+id},body:JSON.stringify({from:process.env.SUPPORT_FROM_EMAIL||"Crelavo <support@crelavo.com>",to,subject,text:subject+". Sign in to your private Business dashboard for details: https://www.crelavo.com/dashboard/business"}),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error("provider");const p=await r.json();if(typeof p.id!=="string"||!p.id||p.id.length>160)throw Error("provider_id");providerId=p.id;}catch{const review=await db.from("business_service_notices").update({state:"review"}).eq("id",id).eq("user_id",owner).eq("state","sending");if(review.error)throw Error("notice_review_unconfirmed");return {sent:false,reason:"notice_provider_review"};}
 const result=await db.from("business_service_notices").update({state:"sent",sent_at:new Date().toISOString(),provider_id:providerId}).eq("id",id).eq("user_id",owner).eq("state","sending").select("id").maybeSingle();
 if(result.error||result.data?.id!==id)throw Error("notice_delivery_unconfirmed");return {sent:true};
}
// Keep the queued notice durable if the provider is off or unavailable. No retries for uncertain sends.
export async function flushManagedNotice(eventKey:string){if(!managedNoticeEnabled())return;try{const q=supabaseAdmin().from("business_service_notices").select("id").eq("event_key",eventKey).eq("state","pending");const r=await (publicBusinessSalesEnabled()?q:q.eq("user_id",process.env.CRELAVO_BUSINESS_BOUND_ACTIVATION_CANARY_ID!)).maybeSingle();if(!r.error&&r.data)await sendManagedNotice(r.data.id);}catch{/* the admin outbox retains the state for review */}}
