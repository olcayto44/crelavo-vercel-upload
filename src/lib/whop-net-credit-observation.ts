import {createHash} from "node:crypto";
import {verifiedWhopPurchase,whopReportedNetMoney} from "./whop-verified-revenue";
import type {supabaseAdmin} from "./supabase";
const prefix="whop_credit_net_observation_v1:";
type DB=ReturnType<typeof supabaseAdmin>;
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
const safePositive=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>0;
export function netCreditObservation(payment:Record<string,unknown>,reference:string,credits:number,now=Date.now()){
 const p=verifiedWhopPurchase(payment,reference,now),n=whopReportedNetMoney(payment);
 if(!p||!n||n.currency!=="usd"||n.amount<=0||n.amount>p.value||!safePositive(credits))return null;
 const grossMicroUSD=Math.floor(p.value*1000000),netMicroUSD=Math.floor(n.amount*1000000);
 if(!safePositive(grossMicroUSD)||!safePositive(netMicroUSD)||netMicroUSD>grossMicroUSD)return null;
 return {schemaVersion:1,paidAt:p.paidAt,grossMicroUSD,netMicroUSD,credits,kind:"purchase_time_provider_net" as const};
}
// New, successfully activated payment only. Do not mutate any balance, historical
// fulfillment, approval, or tariff. A receipt at purchase time is NOT settlement
// reconciliation or proof of ongoing margin after refunds and other costs.
export async function recordNewWhopNetObservation(db:DB,payment:Record<string,unknown>,scope:{reference:string;owner:string;email:string;plan:string;credits:number}){
 const value=netCreditObservation(payment,scope.reference,scope.credits);
 if(!value)return false;
 const [a,f]=await Promise.all([db.auth.admin.getUserById(scope.owner),db.from("payment_fulfillments").select("user_id,plan_id,credits,kind,status,amount_usd").eq("whop_payment_id",scope.reference).maybeSingle()]);
 if(a.error||a.data.user?.id!==scope.owner||!a.data.user.email_confirmed_at||!scope.email||a.data.user.email?.trim().toLowerCase()!==scope.email.trim().toLowerCase()||f.error||!f.data||f.data.user_id!==scope.owner||f.data.plan_id!==scope.plan||f.data.credits!==scope.credits||f.data.kind!=="credits"||f.data.status!=="fulfilled"||Math.abs(Number(f.data.amount_usd)*1000000-value.grossMicroUSD)>1)return false;
 const key=prefix+createHash("sha256").update(scope.reference).digest("hex");
 const r=await db.from("platform_configs").upsert({key,value,description:"Purchase-time Whop USD net observation; not settled income or release approval"},{onConflict:"key",ignoreDuplicates:true});
 return !r.error;
}
export function summarizeNetCreditObservations(rows:{key:string;value:unknown}[],now=Date.now()){
 if(rows.length>100)return null;
 const seen=new Set<string>();let count=0,credits=0,netMicroUSD=0;
 for(const row of rows){
  if(!row.key.startsWith(prefix)||!/^[a-f0-9]{64}$/.test(row.key.slice(prefix.length))||seen.has(row.key))return null;
  seen.add(row.key);const v=obj(row.value),at=typeof v.paidAt==="string"?Date.parse(v.paidAt):NaN;
  if(v.schemaVersion!==1||v.kind!=="purchase_time_provider_net"||!Number.isFinite(at)||at>now||!safePositive(v.grossMicroUSD)||!safePositive(v.netMicroUSD)||v.netMicroUSD>v.grossMicroUSD||!safePositive(v.credits))return null;
  count++;credits+=v.credits;netMicroUSD+=v.netMicroUSD;
  if(!Number.isSafeInteger(credits)||!Number.isSafeInteger(netMicroUSD))return null;
 }
 return {count,credits,netMicroUSD,observedMicroUSDPerCredit:credits?Math.floor(netMicroUSD/credits):null,settlementVerified:false as const,commercialApproval:false as const};
}
