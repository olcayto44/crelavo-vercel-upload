import {BUSINESS_WHOP_COMPANY_ID} from "./business-whop-plans.ts";
import {verifyCreativePayment} from "./business-whop-payment-proof.ts";
type Paid=Extract<ReturnType<typeof verifyCreativePayment>,{ok:true}>;
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
const time=(v:unknown)=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(v)?Date.parse(v):NaN;
export function verifyBusinessMembership(raw:unknown,payment:unknown,proof:Paid,email:string,now:string){
 const m=obj(raw),p=obj(payment),user=obj(m.user),paymentUser=obj(p.user);
 const plans=[obj(m.plan).id,obj(m.variant).id,m.plan_id,m.variant_id].filter(v=>v!==undefined&&v!==null);
 const accounts=[obj(m.company).id,obj(m.account).id].filter(v=>v!==undefined&&v!==null);
 if(m.id!==proof.membershipId||p.id!==proof.paymentId||obj(m.product).id!==proof.productId||!plans.length||plans.some(v=>v!==proof.planId)||!accounts.length||accounts.some(v=>v!==BUSINESS_WHOP_COMPANY_ID)||typeof user.id!=="string"||!user.id||user.id!==paymentUser.id||typeof user.email!=="string"||user.email.trim().toLowerCase()!==email.trim().toLowerCase())return {ok:false as const,reason:"membership_identity_mismatch"};
 // Conservative first-release policy: pending cancellation requires review rather than automatic activation.
 if(m.status!=="active"||m.cancel_at_period_end!==false||m.canceled_at!==null||m.payment_collection_paused!==false||m.promo_code!==null)return {ok:false as const,reason:"membership_status_review"};
 const start=time(m.renewal_period_start),end=time(m.renewal_period_end),paid=time(p.paid_at),n=time(now);
 if(![start,end,paid,n].every(Number.isFinite)||start>n||end<=n||paid<start||paid>=end||paid>n||end-start!==(proof.billing==="annual"?365:30)*86400000)return {ok:false as const,reason:"paid_period_unverified"};
 // Read-only evidence. This is not checkout binding or approval to issue entitlements.
 return {ok:true as const,startsAt:new Date(start).toISOString(),endsAt:new Date(end).toISOString(),paidAt:new Date(paid).toISOString(),status:"active" as const};
}
