import {verifiedWhopPurchase,whopReportedNetMoney} from "./whop-verified-revenue";
export function verifiedPartnerPayment(payment:Record<string,unknown>,reference:string,billing:string,kind:string,eligible:boolean,now=Date.now()){
 const paid=verifiedWhopPurchase(payment,reference,now),net=whopReportedNetMoney(payment);
 if(!paid||!net||net.currency!=="usd"||net.amount<=0||net.amount>paid.value||!eligible)return null;
 const reason=String(payment.billing_reason??payment.billingReason??"");
 // Only an initial full subscription charge or a one-time purchase. Renewal commissions remain off.
 if(kind==="subscription"&&(!["monthly","yearly"].includes(billing)||reason!=="subscription_create"))return null;
 if(kind==="topup"&&(billing!=="one_time"||!["one_time","one_time_purchase"].includes(reason)))return null;
 if(!["subscription","topup"].includes(kind))return null;
 const at=Date.parse(paid.paidAt);
 if(now-at>30*86400000)return null;
 return {...paid,netUsd:net.amount,holdUntil:new Date(at+30*86400000).toISOString().slice(0,10)};
}
export function matchesPartnerCheckout(row:{checkout_url:unknown;started_at:unknown},plan:string,code:string,paidAt:string){
 const start=Date.parse(String(row.started_at)),end=Date.parse(paidAt);
 if(!Number.isFinite(start)||!Number.isFinite(end)||start>end||end-start>30*86400000)return false;
 try{const u=new URL(String(row.checkout_url));return u.origin==="https://whop.com"&&u.pathname==="/checkout/"+encodeURIComponent(plan)&&u.searchParams.getAll("ref").length===1&&u.searchParams.get("ref")===code;}catch{return false;}
}

// An eligible paid receipt is not by itself evidence that credits were delivered.
export function matchesFulfilledPartnerPayment(row:unknown,scope:{reference:string;owner:string;plan?:string;credits?:number;amount:number}){
 if(!row||typeof row!=="object"||Array.isArray(row))return false;
 const r=row as Record<string,unknown>;
 const amount=typeof r.amount_usd==="number"||typeof r.amount_usd==="string"&&/^\d+(?:\.\d{1,2})?$/.test(r.amount_usd)?Number(r.amount_usd):NaN;
 return /^pay_[A-Za-z0-9_-]{1,156}$/.test(scope.reference)&&!!scope.owner&&Number.isFinite(scope.amount)&&scope.amount>0&&r.whop_payment_id===scope.reference&&r.user_id===scope.owner&&typeof r.plan_id==="string"&&r.plan_id.startsWith("plan_")&&(!scope.plan||r.plan_id===scope.plan)&&r.kind==="credits"&&r.status==="fulfilled"&&Number.isSafeInteger(r.credits)&&Number(r.credits)>0&&(scope.credits===undefined||r.credits===scope.credits)&&Number.isFinite(amount)&&Math.abs(amount-scope.amount)<0.000001;
}
