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
