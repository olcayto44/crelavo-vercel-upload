import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {readBusinessConfig,businessBudget} from "@/lib/business-sales-config";
import {checkBoundBusinessActivation,activateBoundBusinessCanary} from "@/lib/business-bound-activation";
import {assertBusinessPaymentJournalClear} from "@/lib/business-payment-journal";
import {verifyBusinessMembership} from "@/lib/business-whop-membership-proof";
import {verifyCreativePayment} from "@/lib/business-whop-payment-proof";
import {whopReversalNoticeExists} from "@/lib/whop-reversal-notice";
import {rateLimit,rateLimitResponse,noStoreJson} from "@/lib/security";
export const dynamic="force-dynamic";
export const maxDuration=30;
export async function POST(request:Request){
 const access=await requireAdminPermission(request,"owner");if(!access.ok)return access.response;
 const rate=rateLimit({key:"business-proof:"+access.context.email,limit:5,windowMs:60000});if(!rate.allowed)return rateLimitResponse(rate.resetAt);
 const body=await request.json().catch(()=>null);
 const paymentId=typeof body?.paymentId==="string"?body.paymentId.trim():"",membershipId=typeof body?.membershipId==="string"?body.membershipId.trim():"",userId=typeof body?.userId==="string"?body.userId.trim():"";
 if(!/^pay_[A-Za-z0-9_-]{3,156}$/.test(paymentId)||!/^mem_[A-Za-z0-9_-]{3,156}$/.test(membershipId)||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId))return noStoreJson({error:"Valid payment, membership and customer user IDs are required."},{status:400});
 const key=process.env.WHOP_API_KEY?.trim();if(!key)return noStoreJson({error:"Whop API key unavailable."},{status:503});
 try{
 const db=supabaseAdmin();
 const user=await db.auth.admin.getUserById(userId);
 if(user.error||!user.data.user?.email||!user.data.user.email_confirmed_at)return noStoreJson({error:"Verified customer account not found."},{status:409});
 if(await whopReversalNoticeExists(paymentId))return noStoreJson({error:"Payment reversal requires review."},{status:409});
 const response=await fetch("https://api.whop.com/api/v1/payments/"+encodeURIComponent(paymentId),{headers:{Authorization:"Bearer "+key,Accept:"application/json","Api-Version-Date":"2026-11-25"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
 if(!response.ok)return noStoreJson({error:"Whop payment lookup failed.",providerStatus:response.status},{status:502});
 const payment=await response.json();
 const proof=verifyCreativePayment(payment,{paymentId,membershipId,email:user.data.user.email});
 if(!proof.ok)return noStoreJson({verified:false,reason:proof.reason,activated:false});
 const {config}=await readBusinessConfig();
 const current=config.packages.find(p=>p.id===proof.packageId);
 if(!current||businessBudget(current.price,proof.billing,config.annualDiscount).totalUSD!==proof.subtotalUSD||current.images!==proof.limits.images||current.videos!==proof.limits.videos||current.videos*current.maxSeconds!==proof.limits.seconds)return noStoreJson({verified:false,reason:"package_version_mismatch",activated:false});
 const membershipResponse=await fetch("https://api.whop.com/api/v1/memberships/"+encodeURIComponent(membershipId),{headers:{Authorization:"Bearer "+key,Accept:"application/json","Api-Version-Date":"2026-11-25"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!membershipResponse.ok)return noStoreJson({verified:false,paymentVerified:true,reason:"membership_lookup_failed",activated:false});
 const membership=verifyBusinessMembership(await membershipResponse.json(),payment,proof,user.data.user.email,new Date().toISOString());
 if(!membership.ok)return noStoreJson({verified:false,paymentVerified:true,reason:membership.reason,activated:false});
 if(await whopReversalNoticeExists(paymentId))return noStoreJson({verified:false,reason:"payment_reversal_requires_review",activated:false});
 try{await assertBusinessPaymentJournalClear(paymentId,membershipId)}catch{return noStoreJson({verified:false,paymentVerified:true,reason:"business_payment_journal_review_required",activated:false})}
 const binding=await checkBoundBusinessActivation(userId,payment,proof,membership);
 if(body.confirmTestActivation===true){
  if(!binding)return noStoreJson({verified:false,paymentVerified:true,reason:"checkout_binding_unverified",activated:false},{status:409});
  try{return noStoreJson({verified:true,proof,membership,checkoutBindingVerified:true,...await activateBoundBusinessCanary(userId,payment,proof,membership)})}catch{return noStoreJson({verified:false,paymentVerified:true,reason:"activation_not_confirmed",activated:false},{status:409})}
 }
 return noStoreJson({verified:true,proof,membership,checkoutBindingVerified:!!binding,activated:false,productionEnabled:false,reviewRequired:"Test activation requires a real server-created checkout binding and explicit canary approval."});
 }catch{return noStoreJson({error:"Creative payment proof could not be verified."},{status:503})}
}
