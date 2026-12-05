import "server-only";
import {z} from "zod";
import {supabaseAdmin} from "@/lib/supabase";
import {businessWhopPlans,businessWhopPlanById} from "@/lib/business-whop-plans";
import {readBusinessConfig,businessBudget} from "@/lib/business-sales-config";
import {verifyCreativePayment} from "@/lib/business-whop-payment-proof";
import {verifyBusinessMembership} from "@/lib/business-whop-membership-proof";
import {checkBoundBusinessActivation} from "@/lib/business-bound-activation";
import {assertBusinessPaymentJournalClear} from "@/lib/business-payment-journal";
import {whopReversalNoticeExists} from "@/lib/whop-reversal-notice";
// Explicit pilot only. Never activate the live database or an unapproved payment.
export function managedBillingPilotEnabled(){return process.env.VERCEL_ENV!=="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://bwzxdxqgrgbsvndinmrv.supabase.co"&&process.env.CRELAVO_BUSINESS_MANAGED_BILLING_TEST_ENABLED==="1"&&!!process.env.CRELAVO_BUSINESS_BOUND_ACTIVATION_CANARY_ID}
export function managedBillingLiveEnabled(){return process.env.VERCEL_ENV==="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://yahegfagwxvixjnybkaw.supabase.co"&&process.env.CRELAVO_BUSINESS_MANAGED_SERVICE_LIVE==="1"&&process.env.CRELAVO_BUSINESS_MANAGED_BILLING_LIVE==="1"&&!!process.env.WHOP_API_KEY?.trim()&&!!process.env.WHOP_WEBHOOK_SECRET?.trim();}
export function managedBillingEnabled(){return managedBillingLiveEnabled()||managedBillingPilotEnabled();}
export function publicBusinessSalesEnabled(){return managedBillingLiveEnabled()&&process.env.CRELAVO_BUSINESS_PUBLIC_SALES_LIVE==="1";}
export function managedCheckoutPlans(owner:string,email:string){
 if(managedBillingLiveEnabled()){
  if(publicBusinessSalesEnabled())return Object.values(businessWhopPlans).map(p=>p.planId);
  const configured=process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if(process.env.CRELAVO_BUSINESS_OWNER_CHECKOUT_LIVE==="1"&&configured&&email.trim().toLowerCase()===configured){const p=process.env.CRELAVO_BUSINESS_CHECKOUT_APPROVED_PLAN_ID;return p&&businessWhopPlanById(p)?[p]:[];}
  return [];
 }
 if(!managedBillingPilotEnabled()||owner!==process.env.CRELAVO_BUSINESS_BOUND_ACTIVATION_CANARY_ID)return [];
 const p=process.env.CRELAVO_BUSINESS_CHECKOUT_APPROVED_PLAN_ID;return p&&businessWhopPlanById(p)?[p]:[];
}
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
const payId=z.string().regex(/^pay_[A-Za-z0-9_-]{3,156}$/),memId=z.string().regex(/^mem_[A-Za-z0-9_-]{3,156}$/);
async function readWhop(kind:"payments"|"memberships",id:string,key:string){const r=await fetch("https://api.whop.com/api/v1/"+kind+"/"+encodeURIComponent(id),{headers:{Authorization:"Bearer "+key,Accept:"application/json","Api-Version-Date":"2026-11-25"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error("provider_lookup_unconfirmed");return obj(await r.json())}
export async function reconcileManagedPayment(paymentId:string,membershipId:string){
 if(!managedBillingEnabled())return {activated:false,reason:"managed_billing_disabled"};
 if(!payId.safeParse(paymentId).success||!memId.safeParse(membershipId).success||(!managedBillingLiveEnabled()&&process.env.CRELAVO_BUSINESS_BOUND_ACTIVATION_PAYMENT_ID!==paymentId))return {activated:false,reason:"exact_payment_approval_required"};
 const key=process.env.WHOP_API_KEY?.trim();if(!key)throw Error("provider_lookup_unavailable");
 const db=supabaseAdmin(),payment=await readWhop("payments",paymentId,key),reason=payment.billing_reason;
 if(payment.id!==paymentId||obj(payment.membership).id!==membershipId||!["subscription_create","subscription_cycle"].includes(String(reason)))return {activated:false,reason:"payment_identity_unverified"};
 const renewal=reason==="subscription_cycle";
 const bindingId=z.string().uuid().safeParse(obj(payment.metadata).crelavo_business_binding_id);
 let b=renewal?await db.from("business_checkout_bindings").select("id,user_id,plan_id,term_id").eq("membership_id",membershipId).not("term_id","is",null).maybeSingle():bindingId.success?await db.from("business_checkout_bindings").select("id,user_id,plan_id,term_id").eq("id",bindingId.data).maybeSingle():null;
 if(b?.error)throw Error("checkout_binding_unavailable");
 // Hosted checkout uses the same verified-email ownership model as existing Studio.
 // Require a single matching server-recorded intent, exact provider payment, plan and payment time.
 let hosted=false;
 if(!renewal&&!bindingId.success&&managedBillingLiveEnabled()){
 const email=String(obj(payment.user).email??"").trim().toLowerCase();
 const paid=typeof payment.paid_at==="string"?Date.parse(payment.paid_at):NaN;
 const ids=[obj(payment.plan).id,obj(payment.variant).id,payment.plan_id,payment.variant_id].filter(v=>v!==undefined&&v!==null);
 if(!email||!Number.isFinite(paid)||!ids.length||new Set(ids).size!==1||!businessWhopPlanById(ids[0]))return {activated:false,reason:"hosted_payment_identity_unverified"};
 const profile=await db.from("profiles").select("id").eq("email",email).limit(2);
 if(profile.error||profile.data.length!==1)return {activated:false,reason:"hosted_account_unverified"};
 const candidates=await db.from("business_checkout_bindings").select("id,user_id,plan_id,term_id,checkout_id,payment_id,membership_id,created_at,expires_at").eq("user_id",profile.data[0].id).eq("plan_id",String(ids[0])).lte("created_at",new Date(paid).toISOString()).gt("expires_at",new Date(paid).toISOString()).like("checkout_id","hosted_%").limit(2);
 if(candidates.error||candidates.data.length!==1)return {activated:false,reason:"hosted_intent_unverified"};
 const candidate=candidates.data[0];
 if(candidate.checkout_id!=="hosted_"+candidate.id||(candidate.term_id&&(candidate.payment_id!==paymentId||candidate.membership_id!==membershipId)))return {activated:false,reason:"hosted_intent_consumed"};
 b={success:true,data:{id:candidate.id,user_id:candidate.user_id,plan_id:candidate.plan_id,term_id:candidate.term_id},error:null,count:null,status:200,statusText:"OK"};
 hosted=true;
 }
 const owner=b?.data?.user_id;
 if(typeof owner!=="string"||(!managedBillingLiveEnabled()&&owner!==process.env.CRELAVO_BUSINESS_BOUND_ACTIVATION_CANARY_ID))return {activated:false,reason:"checkout_binding_unverified"};
 const u=await db.auth.admin.getUserById(owner);if(u.error||!u.data.user?.email_confirmed_at||!u.data.user.email)return {activated:false,reason:"verified_account_required"};
 if(managedBillingLiveEnabled()&&process.env.CRELAVO_BUSINESS_PUBLIC_SALES_LIVE!=="1"&&!managedCheckoutPlans(owner,u.data.user.email).includes(b?.data?.plan_id??""))return {activated:false,reason:"owner_pilot_plan_not_approved"};
 const proof=verifyCreativePayment(payment,{paymentId,membershipId,email:u.data.user.email});
 if(!proof.ok)return {activated:false,reason:proof.reason};
 if(proof.planId!==b?.data?.plan_id||!businessWhopPlanById(proof.planId))return {activated:false,reason:"plan_binding_mismatch"};
 const {config}=await readBusinessConfig(),pack=config.packages.find(p=>p.id===proof.packageId);
 if(!pack||businessBudget(pack,proof.billing,config.annualDiscount).totalUSD!==proof.subtotalUSD||pack.images!==proof.limits.images||pack.videos!==proof.limits.videos||pack.videos*pack.maxSeconds!==proof.limits.seconds)return {activated:false,reason:"package_version_mismatch"};
 const rawMembership=await readWhop("memberships",membershipId,key);
 const m=verifyBusinessMembership(rawMembership,payment,proof,u.data.user.email,new Date().toISOString());
 if(!m.ok)return {activated:false,reason:m.reason};
 if(await whopReversalNoticeExists(paymentId))return {activated:false,reason:"payment_reversal_requires_review"};
 await assertBusinessPaymentJournalClear(paymentId,membershipId);
 const params={p_user:owner,p_payment:paymentId,p_membership:membershipId,p_plan:proof.planId,p_starts:m.startsAt,p_ends:m.endsAt,p_paid:m.paidAt};
 let binding:{bindingId:string;checkout:string}|null=null;
 if(!renewal){binding=hosted&&b?.data?{bindingId:b.data.id,checkout:"hosted_"+b.data.id}:await checkBoundBusinessActivation(owner,payment,proof,m);if(!binding)return {activated:false,reason:"checkout_binding_unverified"};}
 const result=await db.rpc("business_activate_managed_receipted",{...params,p_binding:binding?.bindingId??null,p_checkout:binding?.checkout??null,p_subtotal:Math.round(proof.subtotalUSD*100),p_total:Math.round(Number(payment.total)*100),p_renewal:renewal});
 if(result.error||!z.string().uuid().safeParse(result.data).success)throw Error("activation_outcome_unconfirmed");
 return {activated:true,reason:"verified_paid_term",termId:result.data};
}
export async function holdManagedAdverseEvent(eventId:string,event:string,paymentId:string,membershipId:string){
 if(!managedBillingPilotEnabled()&&!(process.env.VERCEL_ENV==="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://yahegfagwxvixjnybkaw.supabase.co"&&process.env.CRELAVO_BUSINESS_MANAGED_SERVICE_LIVE==="1"))return;
 if(!["refund.created","dispute.created","payment.failed","membership.deactivated"].includes(event))return;
 const r=await supabaseAdmin().rpc("business_hold_adverse_term",{p_event_id:eventId,p_event:event,p_payment:paymentId,p_membership:membershipId});if(r.error)throw Error("business_adverse_review_unconfirmed");
}
