import {packages,topUpPackages} from "./data";
import {CREDIT_MAP} from "./credits/map";
import {whopPlanIds} from "./whop";
type Mapping={plan_id:string;credits:number;kind:string};
export function auditUpscaleCreditEconomics(maps:Mapping[],counts:{payments:number;fulfilled:number;pending:number;creditCommits:number}){
 const issues:{product:string;billing:string;reason:string;catalogueCredits:number;recordedCredits:number|null}[]=[];
 for(const p of [...packages,...topUpPackages]){
  if(p.id==="pro_24h_free_trial")continue;
  const modes=p.planType==="topup"?["one_time"] as const:["monthly","yearly"] as const;
  for(const billing of modes){
   const id=whopPlanIds[p.id]?.[billing],matches=maps.filter(m=>m.plan_id===id),rule=CREDIT_MAP.find(r=>r.planId===id);
   const m=matches.length===1?matches[0]:null;
   if(!id||!m||m.kind!=="credits"||m.credits!==p.credits||!rule||rule.kind!=="credits"||rule.credits!==p.credits){
    issues.push({product:p.name,billing,reason:"base_credit_mapping_mismatch",catalogueCredits:p.credits,recordedCredits:m?.credits??null});
   }
   // Both checkout entry points share creditsForBilling; base mapping differences are still reviewed.
  }
 }
 // No settlement-net amount is stored in payment_transactions or fulfillment records.
 // Catalogue and gross payment totals are never accepted as verified net-credit proceeds.
 return {issues,...counts,netCreditFloorMicroUSD:null,commercialApproval:false as const,paidDispatch:false as const,blockers:[...(issues.length?["credit_mapping_review"]:[]),...(counts.pending?["unmatched_payments"]:[]),"verified_net_proceeds_missing","variable_delivery_cost_review"]};
}

/** Project only bounded aggregate counters; never expose raw provider data. */
export function summarizeWhopCommercialEvidence(value:unknown, now=Date.now()){
 const object=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
 const root=object(value), payments=object(root.payments), memberships=object(root.memberships);
 const checked=typeof root.checkedAt==="string"?Date.parse(root.checkedAt):NaN;
 if(root.schemaVersion!==4||root.mode!=="read_only_no_credit_changes"||!Number.isFinite(checked)||checked>now)return null;
 const project=(v:Record<string,unknown>)=>{
  const count=(x:unknown)=>typeof x==="number"&&Number.isSafeInteger(x)&&x>=0?x:null;
  return {total:count(v.total),apiVerified:count(v.apiVerified),forbidden:count(object(v.http)["403"]??0),ownerVerified:count(v.ownerVerified),verifiedPaid:count(v.verifiedPaid),ownerVerifiedUsdNet:count(v.ownerVerifiedUsdNet)};
 };
 return {checkedAt:new Date(checked).toISOString(),stale:now-checked>=86400000,payments:project(payments),memberships:project(memberships)};
}
