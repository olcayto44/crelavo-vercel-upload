import "server-only";
import {z} from "zod";
import {supabaseAdmin} from "@/lib/supabase";
import {businessWhopPlanById,businessProviderCatalogReference} from "@/lib/business-whop-plans";
import {readBusinessConfig,businessBudget} from "@/lib/business-sales-config";
import {verifyCreativePayment} from "@/lib/business-whop-payment-proof";
import {verifyBusinessMembership} from "@/lib/business-whop-membership-proof";
import {checkBoundBusinessActivation} from "@/lib/business-bound-activation";
import {assertBusinessPaymentJournalClear} from "@/lib/business-payment-journal";
import {whopReversalNoticeExists} from "@/lib/whop-reversal-notice";
export function liveBusiness(){return process.env.VERCEL_ENV==="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://yahegfagwxvixjnybkaw.supabase.co"&&!!process.env.WHOP_API_KEY?.trim()}
export function managedBillingPilotEnabled(){return liveBusiness()||process.env.VERCEL_ENV!=="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://bwzxdxqgrgbsvndinmrv.supabase.co"&&process.env.CRELAVO_BUSINESS_MANAGED_BILLING_TEST_ENABLED==="1"&&!!process.env.CRELAVO_BUSINESS_BOUND_ACTIVATION_CANARY_ID}
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
const payId=z.string().regex(/^pay_[A-Za-z0-9_-]{3,156}$/),memId=z.string().regex(/^mem_[A-Za-z0-9_-]{3,156}$/);
async function readWhop(kind:"payments"|"memberships",id:string,key:string){const r=await fetch("https://api.whop.com/api/v1/"+kind+"/"+encodeURIComponent(id),{headers:{Authorization:"Bearer "+key,Accept:"application/json","Api-Version-Date":"2026-11-25"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error("provider_lookup_unconfirmed");return obj(await r.json())}
export async function reconcileManagedPayment(paymentId:string,membershipId:string){
 if(!managedBillingPilotEnabled())return {activated:false,reason:"managed_billing_pilot_disabled"};
 if(!payId.safeParse(paymentId).success||!memId.safeParse(membershipId).success||(!liveBusiness()&&process.env.CRELAVO_BUSINESS_BOUND_ACTIVATION_PAYMENT_ID!==paymentId))return {activated:false,reason:"exact_payment_approval_required"};
 const key=process.env.WHOP_API_KEY?.trim();if(!key)throw Error("provider_lookup_unavailable");
 const db=supabaseAdmin(),payment=await readWhop("payments",paymentId,key),reason=payment.billing_reason;
 if(payment.id!==paymentId||obj(payment.membership).id!==membershipId||!["subscription_create","subscription_cycle"].includes(String(reason)))return {activated:false,reason:"payment_identity_unverified"};
 const renewal=reason==="subscription_cycle";
 const bindingId=z.string().uuid().safeParse(obj(payment.metadata).crelavo_business_binding_id);
 const b=renewal?await db.from("business_checkout_bindings").select("id,user_id,plan_id,term_id").eq("membership_id",membershipId).not("term_id","is",null).maybeSingle():bindingId.success?await db.from("business_checkout_bindings").select("id,user_id,plan_id,term_id").eq("id",bindingId.data).maybeSingle():null;
 if(b?.error)throw Error("checkout_binding_unavailable");
 const owner=b?.data?.user_id;
 if(typeof owner!=="string"||(!liveBusiness()&&owner!==process.env.CRELAVO_BUSINESS_BOUND_ACTIVATION_CANARY_ID))return {activated:false,reason:"checkout_binding_unverified"};
 const u=await db.auth.admin.getUserById(owner);if(u.error||!u.data.user?.email_confirmed_at||!u.data.user.email)return {activated:false,reason:"verified_account_required"};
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
 if(!renewal){binding=await checkBoundBusinessActivation(owner,payment,proof,m);if(!binding)return {activated:false,reason:"checkout_binding_unverified"};}
 const result=await db.rpc("business_activate_managed_receipted",{...params,p_binding:binding?.bindingId??null,p_checkout:binding?.checkout??null,p_subtotal:Math.round(proof.subtotalUSD*100),p_total:Math.round(Number(payment.total)*100),p_renewal:renewal});
 if(result.error||!z.string().uuid().safeParse(result.data).success)throw Error("activation_outcome_unconfirmed");
 return {activated:true,reason:"verified_paid_term",termId:result.data};
}
export async function holdManagedAdverseEvent(eventId:string,event:string,paymentId:string,membershipId:string){
 if(!managedBillingPilotEnabled())return;
 if(!["refund.created","dispute.created","payment.failed","membership.deactivated"].includes(event))return;
 const r=await supabaseAdmin().rpc("business_hold_adverse_term",{p_event_id:eventId,p_event:event,p_payment:paymentId,p_membership:membershipId});if(r.error)throw Error("business_adverse_review_unconfirmed");
}

export async function businessBillingKnownReference(paymentId:string|null,membershipId:string|null){
 if(process.env.VERCEL_ENV!=="production"||process.env.NEXT_PUBLIC_SUPABASE_URL!=="https://yahegfagwxvixjnybkaw.supabase.co")return false;
 const db=supabaseAdmin();
 for(const [col,id] of [["payment_id",paymentId],["membership_id",membershipId]] as const){
  if(!id)continue;
  const r=await db.from("business_creative_terms").select("id").eq(col,id).limit(1);
  if(r.error)throw Error("business_billing_lookup_unavailable");
  if(r.data?.length)return true;
 }
 return false;
}
export async function businessBillingProviderReference(paymentId:string|null,membershipId:string|null){
 if(process.env.VERCEL_ENV!=="production"||process.env.NEXT_PUBLIC_SUPABASE_URL!=="https://yahegfagwxvixjnybkaw.supabase.co")return false;
 const key=process.env.WHOP_API_KEY?.trim();
 const id=paymentId&&payId.safeParse(paymentId).success?paymentId:membershipId&&memId.safeParse(membershipId).success?membershipId:null;
 if(!key||!id)throw Error("provider_reference_unconfirmed");
 return businessProviderCatalogReference(await readWhop(id===paymentId?"payments":"memberships",id,key),id);
}
