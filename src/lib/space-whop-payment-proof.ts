import {BUSINESS_WHOP_COMPANY_ID} from "./business-whop-plans";
import {spaceWhopPlanById,isSpaceWhopProduct} from "./space-whop-plans";
import {spaceSubscriptionQuote} from "./space-design-credit-packs";
import {whopLookupPaymentSucceeded} from "./whop-payment-state";
export const spaceObject=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
const obj=spaceObject;
const matches=(expected:string,values:unknown[])=>{const present=values.filter(v=>v!=null);return present.length>0&&present.every(v=>v===expected)};
const money=(v:unknown)=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&Math.abs(v*100-Math.round(v*100))<0.00001?Math.round(v*100):null;
const email=(v:unknown)=>typeof v==="string"?v.trim().toLowerCase():"";
const time=(v:unknown)=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(v)?Date.parse(v):NaN;
const exactTime=(values:unknown[])=>{const ts=values.filter(x=>x!=null).map(time);return ts.length&&ts.every(t=>Number.isFinite(t)&&t===ts[0])?ts[0]:NaN};
export function spacePaymentPlan(raw:unknown){
 const p=obj(raw),plans=[obj(p.plan).id,obj(p.variant).id,p.plan_id,p.variant_id].filter(v=>v!=null);
 return plans.length&&plans.every(v=>v===plans[0])?spaceWhopPlanById(plans[0]):undefined;
}
export function verifySpacePayment(raw:unknown,expected:{paymentId:string;membershipId:string;email:string}){
 const p=obj(raw),plan=spacePaymentPlan(p),user=obj(p.user);
 if(!plan||!/^pay_[A-Za-z0-9_-]{3,156}$/.test(expected.paymentId)||!/^mem_[A-Za-z0-9_-]{3,156}$/.test(expected.membershipId)||p.id!==expected.paymentId||!matches(expected.membershipId,[obj(p.membership).id,p.membership_id])||!matches(plan.productId,[obj(p.product).id,p.product_id])||!matches(BUSINESS_WHOP_COMPANY_ID,[obj(p.account).id,obj(p.company).id,p.account_id,p.company_id]))return {ok:false as const,reason:"identity_mismatch"};
 const emails=[user.email,p.customer_email].filter(v=>v!=null).map(email);
 if(!email(expected.email)||!emails.length||emails.some(v=>v!==email(expected.email))||typeof user.id!=="string"||!user.id)return {ok:false as const,reason:"customer_mismatch"};
 const renewal=p.billing_reason==="subscription_cycle";
 if(!whopLookupPaymentSucceeded(p)||p.currency!=="usd"||p.promo_code!==null||!(plan.billing==="annual"?p.billing_reason==="one_time":p.billing_reason==="subscription_create"||renewal))return {ok:false as const,reason:"payment_review_required"};
 const q=spaceSubscriptionQuote(plan.pack,plan.billing),subtotal=money(p.subtotal),total=money(p.total);
 if(subtotal!==q.totalCents||total===null||total<subtotal)return {ok:false as const,reason:"price_mismatch"};
 if(!Array.isArray(p.refunds)||p.refunds.length||!Array.isArray(p.disputes)||p.disputes.length||p.refunded_amount!==0||p.dispute_alerted_at!==null)return {ok:false as const,reason:"reversal_evidence_unconfirmed"};
 const paid=time(p.paid_at);
 if(!Number.isFinite(paid))return {ok:false as const,reason:"paid_time_missing"};
 return {ok:true as const,plan,paymentId:expected.paymentId,membershipId:expected.membershipId,providerUser:user.id,subtotal,total,renewal,paid};
}
type Verified=Extract<ReturnType<typeof verifySpacePayment>,{ok:true}>;
export function verifySpaceMembership(raw:unknown,p:Verified,expectedEmail:string,now:string){
 const m=obj(raw),user=obj(m.user);
 if(m.id!==p.membershipId||!matches(p.plan.planId,[obj(m.plan).id,obj(m.variant).id,m.plan_id,m.variant_id])||!matches(p.plan.productId,[obj(m.product).id,m.product_id])||!matches(BUSINESS_WHOP_COMPANY_ID,[obj(m.account).id,obj(m.company).id,m.account_id,m.company_id])||user.id!==p.providerUser||email(user.email)!==email(expectedEmail))return {ok:false as const,reason:"membership_identity_mismatch"};
 if(m.status!=="active"||m.canceled_at!==null||m.payment_collection_paused!==false||m.promo_code!==null)return {ok:false as const,reason:"membership_review"};
 const annual=p.plan.billing==="annual",days=annual?365:30,ms=days*86400000;
 if(!annual&&m.cancel_at_period_end!==false)return {ok:false as const,reason:"membership_cancel_review"};
 const end=exactTime([m.current_period_end,m.renewal_period_end,...(annual?[m.expires_at]:[])]);
 let start=exactTime([m.current_period_start,m.renewal_period_start]);
 if(annual&&m.current_period_start==null&&m.renewal_period_start==null&&Number.isFinite(time(m.expires_at)))start=end-ms;
 const n=time(now);
 if(annual&&(!Number.isFinite(time(m.expires_at))||time(m.expires_at)!==end))return {ok:false as const,reason:"fixed_expiry_unconfirmed"};
 if(![start,end,n,p.paid].every(Number.isFinite)||start>n||end<=n||p.paid<start||p.paid>=end||p.paid>n||end-start!==ms)return {ok:false as const,reason:"period_unconfirmed"};
 return {ok:true as const,startsAt:new Date(start).toISOString(),endsAt:new Date(end).toISOString(),paidAt:new Date(p.paid).toISOString()};
}

// Routing is deliberately broader than payment proof: conflicting or nested Space
// hints are sent to the dedicated review path, never to a legacy credit wallet.
export function spaceWebhookCatalog(...sources:unknown[]){
 const items=sources.flatMap(source=>{const p=obj(source),pay=obj(p.payment);return [p,pay,obj(p.membership),obj(p.member),obj(pay.membership),obj(pay.member)]});
 const plans=items.flatMap(p=>[obj(p.plan).id,obj(p.plan).uid,obj(p.variant).id,p.plan_id,p.variant_id]);
 const products=items.flatMap(p=>[obj(p.product).id,p.product_id]);
 const plan=plans.map(spaceWhopPlanById).find(Boolean);
 const isSpace=!!plan||products.some(isSpaceWhopProduct);
 const hasCatalog=[...plans,...products].some(v=>typeof v==="string"&&v.trim().length>0);
 return {plan,isSpace,hasCatalog};
}
export async function resolveSpaceWebhookScope(
 event:string,catalog:ReturnType<typeof spaceWebhookCatalog>,paymentId:string|null,membershipId:string|null,
 known:(paymentId:string|null,membershipId:string|null)=>Promise<boolean>,
 provider:(paymentId:string|null,membershipId:string|null)=>Promise<boolean>
){
 if(catalog.isSpace)return true;
 const adverse=["refund.created","dispute.created","payment.failed","membership.deactivated"].includes(event);
 const sparseSuccess=event==="payment.succeeded"&&!catalog.hasCatalog;
 if(!(adverse||sparseSuccess)||(!paymentId&&!membershipId))return false;
 if(await known(paymentId,membershipId))return true;
 return !catalog.hasCatalog&&await provider(paymentId,membershipId);
}

export function spaceProviderCatalogReference(raw:unknown,id:string){
 if(obj(raw).id!==id)throw Error("provider_reference_mismatch");
 const catalog=spaceWebhookCatalog(raw);
 if(!catalog.hasCatalog)throw Error("provider_catalog_unconfirmed");
 return catalog.isSpace;
}
