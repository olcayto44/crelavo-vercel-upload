import {verifiedWhopPurchase,whopReportedMoney} from "./whop-verified-revenue";
type Product={planType?:string;credits:number;priceUsd:number;yearlyPriceUsd?:number;setupFeeUsd?:number};
type Payment=Record<string,unknown>;
const record=(v:unknown):Payment=>v&&typeof v==="object"&&!Array.isArray(v)?v as Payment:{};
// Shared decision for both authenticated Whop entry points. Amounts are major USD,
// not guessed cents. Unknown/discounted terms require review rather than full grants.
export function creditPaymentDecision(product:Product,billing:string,payment:Payment,reference:string,now=Date.now()){
 if(!Number.isSafeInteger(product.credits)||product.credits<=0)return {add:false,review:false,reason:"no_credits_to_add"};
 if(product.planType!=="topup"&&product.planType!=="subscription")return {add:false,review:false,reason:"service_subscription_no_credit_balance"};
 const review=(reason:string)=>({add:false,review:true,reason});
 if(product.planType==="topup"?billing!=="one_time":!["monthly","yearly"].includes(billing))return review("payment_terms_review_required");
 const expected=billing==="yearly"?(product.yearlyPriceUsd??product.priceUsd*10):product.priceUsd;
 if(!Number.isFinite(expected)||expected<=0)return review("payment_terms_review_required");
 const money=whopReportedMoney(payment),usd=money.currency==="usd"?money.amount:null;
 const reason=String(payment.billing_reason??payment.billingReason??"");
 const membershipStatus=String(record(payment.membership).status??payment.membership_status??"");
 const setup=product.setupFeeUsd;
 if(product.planType==="subscription"&&(membershipStatus==="trialing"||(reason==="subscription_create"&&typeof setup==="number"&&setup>0&&usd===setup))){
  return {add:false,review:false,reason:setup===0?"free_trial_started_no_full_credits":"preview_setup_payment_no_full_credits"};
 }
 const verified=verifiedWhopPurchase(payment,reference,now);
 if(!verified)return review("verified_payment_required");
 // Full listed payment is the conservative minimum; tax-inclusive amounts can exceed it.
 // No unapproved discounted charge can grant a complete credit package.
 if(verified.value+0.000001<expected)return review("payment_amount_review_required");
 if(product.planType==="subscription"&&!(["subscription_cycle","subscription","subscription_create"].includes(reason)||Math.abs(verified.value-expected)<0.000001))return review("payment_terms_review_required");
 return {add:true,review:false,reason:product.planType==="topup"?"one_time_credit_purchase":"subscription_renewal_credits"};
}
