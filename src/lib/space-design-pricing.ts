import type {SpacePaidAction} from "./space-design-billing";
export type SpaceCostEvidence={providerMicroUsd:number;computeMicroUsd:number;storageMicroUsd:number;reviewMicroUsd:number;retryMicroUsd:number;verified:boolean;verifiedAt:string};
export type SpacePricingPolicy={netMicroUsdPerCredit:number;targetMarginBps:number;verified:boolean};
export function calculateSpaceTariff(action:SpacePaidAction,cost:SpaceCostEvidence,policy:SpacePricingPolicy,now=Date.now()){
 const values=[cost.providerMicroUsd,cost.computeMicroUsd,cost.storageMicroUsd,cost.reviewMicroUsd,cost.retryMicroUsd];
 const valid=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=100000000000;
 const at=Date.parse(cost.verifiedAt);
 if(!cost.verified||!policy.verified||!values.every(valid)||!valid(policy.netMicroUsdPerCredit)||policy.netMicroUsdPerCredit===0||!Number.isInteger(policy.targetMarginBps)||policy.targetMarginBps<0||policy.targetMarginBps>=10000||!Number.isFinite(at)||at>now||now-at>7*86400000)return {action,enabled:false as const,reason:"unverified_cost_or_policy"};
 const total=values.reduce((a,b)=>a+b,0);
 if(total<=0)return {action,enabled:false as const,reason:"missing_cost"};
 const denominator=BigInt(policy.netMicroUsdPerCredit)*BigInt(10000-policy.targetMarginBps);
 const credits=Number((BigInt(total)*BigInt(10000)+denominator-BigInt(1))/denominator);
 if(!Number.isSafeInteger(credits)||credits<1||credits>2147483647)return {action,enabled:false as const,reason:"tariff_overflow"};
 const netRevenueMicroUsd=credits*policy.netMicroUsdPerCredit;
 if(!Number.isSafeInteger(netRevenueMicroUsd))return {action,enabled:false as const,reason:"revenue_overflow"};
 return {action,credits,totalCostMicroUsd:total,netRevenueMicroUsd,contributionMicroUsd:netRevenueMicroUsd-total,marginBps:Math.floor((1-total/netRevenueMicroUsd)*10000),enabled:false as const,reason:"requires_commercial_activation"};
}
// Use lowest realized net credit value across eligible packages, after payment fees and discounts.
// No live tariffs are seeded by this calculator.
