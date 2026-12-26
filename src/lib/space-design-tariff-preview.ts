import {spaceCreditDrafts,spaceBillingPeriods,spaceSubscriptionQuote} from "./space-design-credit-packs.ts";
// Planning only: not a quote, verified evidence, invoice or live tariff.
export type DraftTariffScenario={grossMicroUsdPerCredit:number;revenueHaircutBps:number;targetMarginBps:number};
export type DraftCosts={providerMicroUsd:number;computeMicroUsd:number;storageMicroUsd:number;reviewMicroUsd:number;retryMicroUsd:number};
const amount=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=100000000000;
const bps=(n:number)=>Number.isInteger(n)&&n>=0&&n<10000;
export function previewSpaceTariff(cost:DraftCosts,scenario:DraftTariffScenario){
 const values=[cost.providerMicroUsd,cost.computeMicroUsd,cost.storageMicroUsd,cost.reviewMicroUsd,cost.retryMicroUsd];
 if(!values.every(amount)||!amount(scenario.grossMicroUsdPerCredit)||!bps(scenario.revenueHaircutBps)||!bps(scenario.targetMarginBps))return null;
 const total=values.reduce((a,b)=>a+b,0);
 const net=Number(BigInt(scenario.grossMicroUsdPerCredit)*BigInt(10000-scenario.revenueHaircutBps)/BigInt(10000));
 if(total<=0||net<=0)return null;
 const denominator=BigInt(net)*BigInt(10000-scenario.targetMarginBps);
 const credits=Number((BigInt(total)*BigInt(10000)+denominator-BigInt(1))/denominator);
 if(!Number.isSafeInteger(credits)||credits<1||credits>2147483647)return null;
 return {credits,totalCostMicroUsd:total,netMicroUsdPerCredit:net,enabled:false as const,verified:false as const,reason:"unverified_estimate" as const};
}
// Zero for not-yet-measured added cost is a provider-only lower bound, never a billable quote.

// Derive the lowest gross credit value from all current draft packages and periods.
// Floor microUSD so a discounted, high-volume package cannot be priced at a richer credit value.
export function minimumDraftSpaceCreditValue(){
 const candidates=spaceCreditDrafts.flatMap(pack=>spaceBillingPeriods.map(period=>{
  const q=spaceSubscriptionQuote(pack.id,period);
  return {pack:pack.id,period,grossMicroUsdPerCredit:Number(BigInt(q.totalCents)*BigInt(10000)/BigInt(q.termCredits))};
 }));
 return candidates.reduce((lowest,current)=>current.grossMicroUsdPerCredit<lowest.grossMicroUsdPerCredit?current:lowest);
}
export function previewPackageBoundSpaceTariff(cost:DraftCosts,policy:Pick<DraftTariffScenario,"revenueHaircutBps"|"targetMarginBps">){
 const floor=minimumDraftSpaceCreditValue();
 const estimate=previewSpaceTariff(cost,{grossMicroUsdPerCredit:floor.grossMicroUsdPerCredit,...policy});
 return estimate?{...estimate,creditValueBasis:floor,providerOnlyLowerBound:cost.computeMicroUsd===0&&cost.storageMicroUsd===0&&cost.reviewMicroUsd===0&&cost.retryMicroUsd===0}:null;
}
