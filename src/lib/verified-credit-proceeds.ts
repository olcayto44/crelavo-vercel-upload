import {verifiedWhopPurchase,whopReportedNetMoney} from "./whop-verified-revenue";
type Obj=Record<string,unknown>;
const obj=(v:unknown):Obj=>v&&typeof v==="object"&&!Array.isArray(v)?v as Obj:{};
const text=(v:unknown)=>typeof v==="string"?v.trim():"";
export type FulfilledCreditReceipt={whop_payment_id:string;user_id:string|null;plan_id:string;credits:number;kind:string;status:string};
export type CreditCommit={payment_id:string;user_id:string;credits:number};
export function verifiedCreditProceeds(row:FulfilledCreditReceipt,commit:CreditCommit|null,refunded:boolean,payment:Obj,confirmedEmail:string,now=Date.now()){
 if(refunded||row.status!=="fulfilled"||row.kind!=="credits"||!row.user_id||!commit||commit.payment_id!==row.whop_payment_id||commit.user_id!==row.user_id||commit.credits!==row.credits||!Number.isSafeInteger(row.credits)||row.credits<=0)return null;
 const plans=[text(obj(payment.plan).id),text(payment.plan_id),text(payment.variant_id)].filter(Boolean);
 const emails=[text(obj(payment.user).email),text(payment.customer_email)].filter(Boolean).map(v=>v.toLowerCase());
 if(!row.plan_id||!plans.length||new Set(plans).size!==1||plans[0]!==row.plan_id||!confirmedEmail||!emails.length||new Set(emails).size!==1||emails[0]!==confirmedEmail.trim().toLowerCase())return null;
 const paid=verifiedWhopPurchase(payment,row.whop_payment_id,now),net=whopReportedNetMoney(payment);
 if(!paid||!net||net.currency!=="usd"||net.amount<=0||net.amount>paid.value)return null;
 // Round down, not up. This is a receipt-level proceeds observation, not an approved tariff or net profit.
 const micro=Math.floor(net.amount*1000000);
 if(!Number.isSafeInteger(micro)||micro<=0)return null;
 return {netMicroUSD:micro,grantedCredits:row.credits,netMicroUSDPerCredit:Math.floor(micro/row.credits)};
}
