import "server-only";
import {supabaseAdmin} from "@/lib/supabase";
import {z} from "zod";
import {spaceObject as obj,spacePaymentPlan,verifySpacePayment,verifySpaceMembership,spaceProviderCatalogReference} from "@/lib/space-whop-payment-proof";
import {verifySpaceBillingCatalog} from "@/lib/space-whop-plans";
import {whopReversalNoticeExists} from "@/lib/whop-reversal-notice";
export function liveSpaceLedger(){return process.env.VERCEL_ENV==="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://yahegfagwxvixjnybkaw.supabase.co"}
export function liveSpaceCheckout(){return liveSpaceLedger()&&process.env.SPACE_DESIGN_CHECKOUT_ENABLED==="true"&&process.env.SPACE_DESIGN_COMMERCIAL_ENABLED==="true"&&process.env.SPACE_DESIGN_GENERATE_ENABLED==="true"&&!!process.env.WHOP_API_KEY?.trim()}
export async function spaceCheckoutReady(){
 if(!liveSpaceCheckout())return false;
 const db=supabaseAdmin();
 const [r,catalog]=await Promise.all([
  db.from("space_design_tariffs").select("action,credits").eq("action","generate").eq("enabled",true).maybeSingle(),
  db.from("space_billing_catalog").select("plan_id,product_id,subtotal_cents,monthly_credits,installments,term_days,renewing")
 ]);
 return !r.error&&!catalog.error&&Number.isSafeInteger(r.data?.credits)&&r.data!.credits>0&&verifySpaceBillingCatalog(catalog.data);
}
const pay=z.string().regex(/^pay_[A-Za-z0-9_-]{3,156}$/),mem=z.string().regex(/^mem_[A-Za-z0-9_-]{3,156}$/);
async function readWhop(kind:"payments"|"memberships",id:string,key:string){
 const r=await fetch("https://api.whop.com/api/v1/"+kind+"/"+encodeURIComponent(id),{headers:{Authorization:"Bearer "+key,Accept:"application/json","Api-Version-Date":"2026-11-25"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error("provider_lookup_unconfirmed");return obj(await r.json());
}
export async function reconcileSpacePaid(paymentId:string,membershipId:string){
 if(!liveSpaceLedger()||!pay.safeParse(paymentId).success||!mem.safeParse(membershipId).success)return {activated:false,reason:"scope_unconfirmed"};
 const key=process.env.WHOP_API_KEY?.trim();if(!key)return {activated:false,reason:"provider_lookup_unavailable"};
 const db=supabaseAdmin(),payment=await readWhop("payments",paymentId,key),plan=spacePaymentPlan(payment);
 if(!plan)return {activated:false,reason:"plan_unmapped"};
 const renewal=payment.billing_reason==="subscription_cycle";
 const bid=z.string().uuid().safeParse(obj(payment.metadata).crelavo_space_binding_id);
 const b=renewal?await db.from("space_billing_bindings").select("id,user_id,plan_id,checkout_id,membership_id").eq("membership_id",membershipId).maybeSingle():bid.success?await db.from("space_billing_bindings").select("id,user_id,plan_id,checkout_id,membership_id").eq("id",bid.data).maybeSingle():null;
 if(b?.error||!b?.data||b.data.plan_id!==plan.planId||!b.data.checkout_id||(!renewal&&payment.checkout_configuration_id!==b.data.checkout_id))return {activated:false,reason:"binding_unconfirmed"};
 const account=await db.auth.admin.getUserById(b.data.user_id),u=account.data.user;
 if(account.error||!u?.email_confirmed_at||!u.email)return {activated:false,reason:"verified_account_required"};
 const p=verifySpacePayment(payment,{paymentId,membershipId,email:u.email});
 if(!p.ok)return {activated:false,reason:p.reason};
 const m=verifySpaceMembership(await readWhop("memberships",membershipId,key),p,u.email,new Date().toISOString());
 if(!m.ok)return {activated:false,reason:m.reason};
 if(await whopReversalNoticeExists(paymentId))return {activated:false,reason:"reversal_review"};
 const r=await db.rpc("space_billing_register_paid",{p_user:u.id,p_binding:b.data.id,p_checkout:renewal?null:b.data.checkout_id,p_payment:paymentId,p_membership:membershipId,p_plan:plan.planId,p_subtotal:p.subtotal,p_total:p.total,p_start:m.startsAt,p_end:m.endsAt,p_paid:m.paidAt,p_renewal:renewal});
 if(r.error)return {activated:false,reason:"ledger_registration_unconfirmed"};
 return {activated:r.data==="registered"||r.data==="already_registered",reason:String(r.data)};
}
export async function spaceBillingKnownReference(paymentId:string|null,membershipId:string|null){
 if(!liveSpaceLedger()||!paymentId&&!membershipId)return false;
 const db=supabaseAdmin();
 for(const [col,id] of [["payment_id",paymentId],["membership_id",membershipId]] as const){
  if(!id)continue;
  const r=await db.from("space_billing_terms").select("payment_id").eq(col,id).limit(1);
  if(r.error)throw Error("space_billing_lookup_unavailable");if(r.data?.length)return true;
 }
 return false;
}
export async function holdSpaceEvent(eventId:string,event:string,paymentId:string|null,membershipId:string|null){
 if(!liveSpaceLedger())return false;
 const r=await supabaseAdmin().rpc("space_billing_hold",{p_event_id:eventId,p_event:event,p_payment:paymentId,p_membership:membershipId});
 return !r.error;
}
// Sparse signed events require confirmed provider identity and catalogue before
// they can fall through to legacy processing.
export async function spaceBillingProviderReference(paymentId:string|null,membershipId:string|null){
 if(!liveSpaceLedger())return false;
 const key=process.env.WHOP_API_KEY?.trim();if(!key)throw Error("provider_lookup_unavailable");
 const id=paymentId&&pay.safeParse(paymentId).success?paymentId:membershipId&&mem.safeParse(membershipId).success?membershipId:null;
 if(!id)throw Error("provider_reference_unconfirmed");
 const raw=await readWhop(id===paymentId?"payments":"memberships",id,key);
 return spaceProviderCatalogReference(raw,id);
}
