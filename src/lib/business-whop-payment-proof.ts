import {businessWhopPlan,businessWhopPlanById,BUSINESS_WHOP_COMPANY_ID} from "./business-whop-plans.ts";
import {creativePackages,creativeBudget} from "./ecommerce-creative-packages.ts";
import {whopLookupPaymentSucceeded} from "./whop-payment-state.ts";
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
const cents=(n:unknown)=>typeof n==="number"&&Number.isFinite(n)&&n>=0&&Math.abs(n*100-Math.round(n*100))<0.00001?Math.round(n*100):null;
// Strict offline validation. A successful result is evidence, never permission to activate.
export function verifyCreativePayment(raw:unknown,expected:{paymentId:string;email:string;membershipId:string}){
 const p=obj(raw),plan=obj(p.plan),product=obj(p.product),membership=obj(p.membership),company=obj(p.company),account=obj(p.account);
 const variant=obj(p.variant);
 const supplied=[plan.id,variant.id,p.plan_id,p.variant_id].filter(v=>v!==undefined&&v!==null);
 if(!supplied.length||supplied.some(v=>typeof v!=="string"||!v)||new Set(supplied).size!==1)return {ok:false as const,reason:"plan_identity_conflict"};
 const key=businessWhopPlanById(supplied[0]);
 if(!key)return {ok:false as const,reason:"unmapped_plan"};
 const mapped=businessWhopPlan(key)!;
 const [packageId,billing]=key.split("_") as ["starter"|"growth"|"premium","monthly"|"annual"];
 const pack=creativePackages.find(x=>x.id===packageId)!;
 const price=creativeBudget(pack.price,billing).totalUSD;
 const ids=[company.id,account.id].filter(x=>typeof x==="string"&&x);
 if(!/^pay_[A-Za-z0-9_-]{3,156}$/.test(expected.paymentId)||!/^mem_[A-Za-z0-9_-]{3,156}$/.test(expected.membershipId)||!expected.email.trim()||p.id!==expected.paymentId||membership.id!==expected.membershipId||product.id!==mapped.productId||ids.length===0||ids.some(id=>id!==BUSINESS_WHOP_COMPANY_ID))return {ok:false as const,reason:"identity_mismatch"};
 if(String(obj(p.user).email??"").trim().toLowerCase()!==expected.email.trim().toLowerCase())return {ok:false as const,reason:"customer_mismatch"};
 if(!whopLookupPaymentSucceeded(p)||p.currency!=="usd"||!["subscription_create","subscription_cycle"].includes(String(p.billing_reason))||p.promo_code!==null)return {ok:false as const,reason:"payment_review_required"};
 const subtotal=cents(p.subtotal),total=cents(p.total),expectedCents=cents(price);
 if(subtotal!==expectedCents||total===null||subtotal===null||total<subtotal)return {ok:false as const,reason:"price_mismatch"};
 if(!Array.isArray(p.refunds)||p.refunds.length||!Array.isArray(p.disputes)||p.disputes.length||p.refunded_amount!==0||p.dispute_alerted_at!==null)return {ok:false as const,reason:"reversal_evidence_unconfirmed"};
 return {ok:true as const,packageId,billing,planId:mapped.planId,productId:mapped.productId,paymentId:expected.paymentId,membershipId:expected.membershipId,subtotalUSD:price,limits:{images:pack.images,videos:pack.videos,seconds:pack.videos*pack.maxSeconds}};
}
