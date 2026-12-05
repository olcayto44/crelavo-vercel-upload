import {creativePackages,creativeBudget} from "./ecommerce-creative-packages.ts";
type PackageId=typeof creativePackages[number]["id"];
type Billing="monthly"|"annual";
// Quotes are advisory; tax-exclusive gross revenue is not net settlement.
// All cost inputs must be server-side evidence or explicit owner-entered estimates.
export function creativeCostEnvelope(input:{packageId:PackageId;billing:Billing;paymentFeeBps:number;affiliateBps:number;targetMarginBps:number;fixedCostMicroUSD:number;imageCostMicroUSD:number|null;videoSecondCostMicroUSD:number|null;revisionCostMicroUSD:number|null;characterCostMicroUSD:number|null;brandCostMicroUSD:number|null}){
 const p=creativePackages.find(p=>p.id===input.packageId);
 const bps=[input.paymentFeeBps,input.affiliateBps,input.targetMarginBps];
 if(!p||!["monthly","annual"].includes(input.billing)||bps.some(n=>!Number.isInteger(n)||n<0||n>10000)||bps.reduce((a,b)=>a+b,0)>10000||!Number.isSafeInteger(input.fixedCostMicroUSD)||input.fixedCostMicroUSD<0)throw Error("invalid_cost_policy");
 const grossMicro=Math.round(creativeBudget(p.price,input.billing).monthlyUSD*1000000);
 const overhead=Math.ceil(grossMicro*(input.paymentFeeBps+input.affiliateBps+input.targetMarginBps)/10000)+input.fixedCostMicroUSD;
 const costCap=Math.max(0,grossMicro-overhead);
 const quantities=[p.images,p.videos*p.maxSeconds,p.revisions,p.ambassadors,p.brands];
 const rates=[input.imageCostMicroUSD,input.videoSecondCostMicroUSD,input.revisionCostMicroUSD,input.characterCostMicroUSD,input.brandCostMicroUSD];
 if(rates.some(n=>n!==null&&(!Number.isSafeInteger(n)||n<0)))throw Error("invalid_cost_rate");
 const complete=rates.every((n,i)=>n!==null||quantities[i]===0);
 const knownCost=quantities.reduce((sum,n,i)=>sum+n*(rates[i]??0),0);
 if(!Number.isSafeInteger(knownCost)||!Number.isSafeInteger(overhead))throw Error("cost_overflow");
 return {grossMicroUSD:grossMicro,providerAndServiceCostCapMicroUSD:costCap,knownCostMicroUSD:knownCost,estimatedTotalCostMicroUSD:complete?knownCost:null,remainingCostRoomMicroUSD:costCap-knownCost,assessment:overhead>grossMicro||knownCost>costCap?"over_budget":complete?"within_estimated_budget":"incomplete_cost_evidence",dispatchEnabled:false as const};
}
