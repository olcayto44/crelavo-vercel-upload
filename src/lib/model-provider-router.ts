// Shared MAGI-2 provider routing and commercial policy. Planning only.
// No network, payment, database or queue mutation; production is hard-disabled.
import {buildMagiPayload,modelRenderGate,type MagiRequest} from "./model-production-contract";
import {kieMagiRequest,estimateKieMagiDraft} from "./model-kie-task-contract";
import {preparePoyoMagi,estimatePoyoMagi} from "./model-poyo-task-contract";
export const providerIds=["poyo","kie","higgsfield"] as const;
export type ProviderId=typeof providerIds[number];
export const modelProviderRegistry={
 poyo:{label:"PoYo.ai",priority:1,pricing:"catalog_verified_credit_rate_usd_estimate",commercial:"unverified",entitlement:"unverified",transport:"offline_only",maxConcurrent:null},
 kie:{label:"Kie.ai",priority:2,pricing:"unapproved_account_estimate",commercial:"unverified",entitlement:"unverified",transport:"offline_only",maxConcurrent:null},
 higgsfield:{label:"Higgsfield",priority:3,pricing:"unapproved_documentation_estimate",commercial:"unverified",entitlement:"unverified",transport:"offline_only",maxConcurrent:null}
} as const;
export function quoteProvider(id:ProviderId,seconds:number){
 if(!Number.isInteger(seconds)||seconds<4||seconds>30)return null;
 if(id==="poyo"){const q=estimatePoyoMagi(seconds)!;return {provider:id,estimatedMicroUsd:q.estimatedMicroUsd,providerCreditMilliunits:q.providerCredits*1000,approved:false as const}}
 if(id==="kie"){const q=estimateKieMagiDraft(seconds)!;return {provider:id,estimatedMicroUsd:q.microUsd,providerCreditMilliunits:q.milliKieCredits,approved:false as const}}
 if(id==="higgsfield")return {provider:id,estimatedMicroUsd:seconds*80000,providerCreditMilliunits:null,approved:false as const};
 return null;
}
export function prepareProviderPayload(id:ProviderId,input:MagiRequest,mediaOrigin:string){
 switch(id){case "poyo":return preparePoyoMagi(input,mediaOrigin);case "kie":return kieMagiRequest(input,mediaOrigin);case "higgsfield":return buildMagiPayload("higgsfield",input,mediaOrigin);default:throw Error("unknown_provider")}
}
export function planProviderCandidates(input:MagiRequest,mediaOrigin:string){
 return providerIds.map(id=>{
 const quote=quoteProvider(id,input.duration);
 try{prepareProviderPayload(id,input,mediaOrigin);return {provider:id,compatible:true,quote,eligible:false,reason:"entitlement_commercial_and_settlement_unverified"} as const}
 catch{return {provider:id,compatible:false,quote,eligible:false,reason:"unsupported_or_invalid_input"} as const}
 }).sort((a,b)=>modelProviderRegistry[a.provider].priority-modelProviderRegistry[b.provider].priority);
}
export function planProviderRouting(input:MagiRequest,mediaOrigin:string){
 const candidates=planProviderCandidates(input,mediaOrigin);
 return {state:"blocked",reason:modelRenderGate.reason,selectedProvider:null,candidates} as const;
}
// A timeout after submission cannot be treated as rejection. Even a provider-reported failure
// is not proof of zero spend. This policy is intentionally only a recommendation for a future
// transactionally persisted dispatcher; it cannot initiate a second provider call.
export type DispatchObservation="not_attempted"|"local_validation_failed"|"submission_unknown"|"accepted"|"provider_failed"|"finished"|"verified_no_dispatch_no_charge";
export function nextRoutingAction(observation:DispatchObservation){
 switch(observation){
 case "not_attempted":case "local_validation_failed":return "review_other_candidate";
 case "verified_no_dispatch_no_charge":return "review_other_candidate_after_receipt";
 case "accepted":return "poll_original_task";
 case "finished":case "provider_failed":case "submission_unknown":default:return "reconcile_original_attempt";
 }
}
// All amounts use integer micro-USD. Margin is on revenue, not markup on cost.
// No customer credit conversion until an approved net credit sale value exists.
export function proposeSalePrice(costMicroUsd:number,overheadMicroUsd:number,marginBps:number,netMicroUsdPerCustomerCredit:number){
 for(const n of [costMicroUsd,overheadMicroUsd,netMicroUsdPerCustomerCredit])if(!Number.isSafeInteger(n)||n<0||n>1000000000)throw Error("invalid_money");
 if(!Number.isInteger(marginBps)||marginBps<0||marginBps>9000||netMicroUsdPerCustomerCredit===0)throw Error("invalid_tariff");
 const total=costMicroUsd+overheadMicroUsd;
 if(total<=0)throw Error("missing_cost");
 const minimumNetRevenue=Math.ceil(total*10000/(10000-marginBps));
 const proposedCustomerCredits=Math.ceil(minimumNetRevenue/netMicroUsdPerCustomerCredit);
 return {totalCostMicroUsd:total,minimumNetRevenueMicroUsd:minimumNetRevenue,proposedCustomerCredits,approved:false as const};
}
export function reviewQueueCapacity(input:{verifiedLimit:number|null;inFlight:number;queued:number;maxQueued:number}){
 if(!Number.isSafeInteger(input.inFlight)||input.inFlight<0||!Number.isSafeInteger(input.queued)||input.queued<0||!Number.isSafeInteger(input.maxQueued)||input.maxQueued<0)throw Error("invalid_queue_counts");
 if(input.verifiedLimit===null||!Number.isSafeInteger(input.verifiedLimit)||input.verifiedLimit<1)return {admit:false,reason:"provider_limit_unverified"} as const;
 if(input.inFlight>=input.verifiedLimit)return {admit:false,reason:"concurrency_limit"} as const;
 if(input.queued>=input.maxQueued)return {admit:false,reason:"queue_limit"} as const;
 return {admit:false,reason:"production_disabled"} as const;
}
