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
   if(billing==="yearly"&&"yearlyCredits" in p&&typeof p.yearlyCredits==="number"&&p.yearlyCredits!==p.credits*12){
    issues.push({product:p.name,billing,reason:"checkout_fallback_annual_grant_mismatch",catalogueCredits:p.yearlyCredits,recordedCredits:p.credits*12});
   }
  }
 }
 // No settlement-net amount is stored in payment_transactions or fulfillment records.
 // Catalogue and gross payment totals are never accepted as verified net-credit proceeds.
 return {issues,...counts,netCreditFloorMicroUSD:null,commercialApproval:false as const,paidDispatch:false as const,blockers:[...(issues.length?["credit_mapping_review"]:[]),...(counts.pending?["unmatched_payments"]:[]),"verified_net_proceeds_missing","variable_delivery_cost_review"]};
}
