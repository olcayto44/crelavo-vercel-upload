import "server-only";
import {z} from "zod";
import {supabaseAdmin} from "@/lib/supabase";
import {verifyCreativePayment} from "@/lib/business-whop-payment-proof";
import {verifyBusinessMembership} from "@/lib/business-whop-membership-proof";
type Payment=Extract<ReturnType<typeof verifyCreativePayment>,{ok:true}>;
type Membership=Extract<ReturnType<typeof verifyBusinessMembership>,{ok:true}>;
const identity=z.object({checkout_configuration_id:z.string().regex(/^ch_[A-Za-z0-9_-]{5,157}$/),metadata:z.object({crelavo_business_binding_id:z.string().uuid()})});
export async function checkBoundBusinessActivation(owner:string,raw:unknown,proof:Payment,membership:Membership){
 const p=identity.safeParse(raw);if(!p.success)return null;
 const bindingId=p.data.metadata.crelavo_business_binding_id,checkout=p.data.checkout_configuration_id;
 const r=await supabaseAdmin().from("business_checkout_bindings").select("id,user_id,checkout_id,plan_id,created_at,expires_at,payment_id,membership_id,term_id").eq("id",bindingId).eq("user_id",owner).maybeSingle();
 const b=r.data,paid=Date.parse(membership.paidAt);
 if(r.error||!b||b.checkout_id!==checkout||b.plan_id!==proof.planId||!Number.isFinite(paid)||paid<Date.parse(b.created_at)||paid>=Date.parse(b.expires_at)||(b.term_id&&(b.payment_id!==proof.paymentId||b.membership_id!==proof.membershipId)))return null;
 return {bindingId,checkout,alreadyActivated:!!b.term_id};
}
// Only called after fresh payment and membership lookups and signed journal verification.
// A separate exact canary payment approval is necessary; defaults are disabled.
export async function activateBoundBusinessCanary(owner:string,raw:unknown,proof:Payment,membership:Membership){
 if(process.env.VERCEL_ENV==="production"||process.env.NEXT_PUBLIC_SUPABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||process.env.CRELAVO_BUSINESS_BOUND_ACTIVATION_TEST_ENABLED!=="1"||process.env.CRELAVO_BUSINESS_BOUND_ACTIVATION_CANARY_ID!==owner||process.env.CRELAVO_BUSINESS_BOUND_ACTIVATION_PAYMENT_ID!==proof.paymentId)throw Error("business_activation_pilot_disabled");
 const binding=await checkBoundBusinessActivation(owner,raw,proof,membership);
 if(!binding)throw Error("checkout_binding_unverified");
 const r=await supabaseAdmin().rpc("business_activate_managed_receipted",{p_user:owner,p_binding:binding.bindingId,p_checkout:binding.checkout,p_payment:proof.paymentId,p_membership:proof.membershipId,p_plan:proof.planId,p_starts:membership.startsAt,p_ends:membership.endsAt,p_paid:membership.paidAt,p_subtotal:Math.round(proof.subtotalUSD*100),p_total:Math.round(z.object({total:z.number().finite().nonnegative()}).parse(raw).total*100),p_renewal:false});
 if(r.error||!z.string().uuid().safeParse(r.data).success)throw Error("activation_outcome_unconfirmed");
 return {termId:r.data,activated:true as const,productionEnabled:false as const};
}
