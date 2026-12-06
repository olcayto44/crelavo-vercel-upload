import {whopLookupPaymentSucceeded} from "./whop-payment-state";
type CreditTerms={id:string;credits:number;planType?:string;priceUsd:number;yearlyPriceUsd?:number;setupFeeUsd?:number};
const obj=(x:unknown):Record<string,unknown>=>x&&typeof x==="object"&&!Array.isArray(x)?x as Record<string,unknown>:{};
const cents=(x:unknown)=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&Math.abs(x*100-Math.round(x*100))<1e-6&&Number.isSafeInteger(Math.round(x*100))?Math.round(x*100):null;
// Whop v1 amounts are in currency units, never ambiguous USD/cents heuristics.
// Missing or discounted payment proof is held for review, not credited at list price.
export function decideWhopCreditPayment(product:CreditTerms,billing:string,payment:Record<string,unknown>){
 const no=(reason:string)=>({add:false as const,reason});
 if(!Number.isSafeInteger(product.credits)||product.credits<=0)return no("no_credits_to_add");
 if(!["subscription","topup"].includes(product.planType??""))return no("service_subscription_no_credit_balance");
 if(!whopLookupPaymentSucceeded(payment)||payment.currency!=="usd"||typeof payment.id!=="string"||!/^pay_[A-Za-z0-9_-]{3,156}$/.test(payment.id))return no("payment_review_required");
 const subtotal=cents(payment.subtotal),total=cents(payment.total),reason=payment.billing_reason,status=obj(payment.membership).status??payment.membership_status;
 if(subtotal===null||total===null||total<subtotal||payment.promo_code!=null)return no("payment_amount_review_required");
 if(product.planType==="topup"){
  if(billing!=="one_time"||reason!=="one_time"||subtotal!==cents(product.priceUsd))return no("payment_amount_review_required");
  return {add:true as const,reason:"one_time_credit_purchase"};
 }
 if(billing!=="monthly"&&billing!=="yearly")return no("payment_amount_review_required");
 const setup=cents(product.setupFeeUsd??0),renewal=cents(billing==="yearly"?product.yearlyPriceUsd??product.priceUsd*10:product.priceUsd);
 if(reason==="subscription_create"&&(status==="trialing"||subtotal===setup)&&subtotal===setup)return no(setup===0?"free_trial_started_no_full_credits":"preview_setup_payment_no_full_credits");
 if(status==="trialing"||!["subscription_create","subscription_cycle","subscription"].includes(String(reason))||renewal===null||renewal<=0||subtotal!==renewal)return no("payment_amount_review_required");
 return {add:true as const,reason:"subscription_renewal_credits"};
}
