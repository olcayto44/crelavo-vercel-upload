import {verifiedWhopPurchase,whopReportedNetMoney} from "./whop-verified-revenue";
const HOLD_MS=30*86400000;
export function commissionReviewEvidence(payment:Record<string,unknown>,row:{payment_reference:unknown;purchase_amount:unknown;commission_amount:unknown;currency:unknown;source:unknown;payout_window:unknown},now=Date.now()){
 const ref=typeof row.payment_reference==="string"?row.payment_reference:"";
 if(row.source!=="whop_webhook"||row.currency!=="USD")return false;
 const paid=verifiedWhopPurchase(payment,ref,now),net=whopReportedNetMoney(payment);
 const gross=Number(row.purchase_amount),commission=Number(row.commission_amount);
 if(!paid||!net||net.currency!=="usd"||!Number.isFinite(gross)||!Number.isFinite(commission)||commission<=0||paid.value!==gross||net.amount>gross||net.amount<=commission)return false;
 const hold=Date.parse(paid.paidAt)+HOLD_MS;
 return Number.isFinite(hold)&&now>=hold&&row.payout_window===new Date(hold).toISOString().slice(0,10);
}
