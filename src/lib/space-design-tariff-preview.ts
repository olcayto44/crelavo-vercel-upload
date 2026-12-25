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
