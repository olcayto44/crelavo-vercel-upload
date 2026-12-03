import {StageDraft,StageTariff,buildImageStagePlan} from "./stage-plan";
import {stageCommercialReview,imageCosts} from "./stage-commercial-policy";
type Provider="minimax"|"stability";
type Readiness={minimax:boolean;stability:boolean;stabilityEdit:boolean};
type Options={readiness:Readiness;availableCredits:number;maximumTotalMicroUSD:number;preferredProvider?:Provider};
// Advisory only. Caller must supply server-verified readiness and wallet data.
// Selection before approval only; never use this to reroute an in-flight attempt.
export function selectImageStagePlan(raw:unknown,rawTariff:unknown,options:Options){
 const draft=StageDraft.parse(raw),tariff=StageTariff.parse(rawTariff);
 if(!Number.isSafeInteger(options.availableCredits)||options.availableCredits<0||!Number.isSafeInteger(options.maximumTotalMicroUSD)||options.maximumTotalMicroUSD<1)throw Error("invalid_selection_budget");
 const referenceRequired=!!draft.referenceJpeg||draft.category==="visual_clone"||(draft.category==="virtual_model_studio"&&draft.count>1);
 const providers:Provider[]=draft.operation?["stability"]:referenceRequired?["minimax"]:options.preferredProvider==="stability"?["stability","minimax"]:["minimax","stability"];
 for(const provider of providers){
  if(options.readiness[provider]!==true||draft.operation&&options.readiness.stabilityEdit!==true)continue;
  const commercial=stageCommercialReview(tariff,provider);
  if(draft.operation?!commercial.editReady:!commercial.imageReady)continue;
  const plan=buildImageStagePlan(draft,tariff,provider);
  if(plan.maximumProviderMicroUSD>options.maximumTotalMicroUSD)continue;
  const estimatedUnit=draft.operation?imageCosts.stabilityEdit:provider==="minimax"?imageCosts.minimax:imageCosts.stabilityCore;
  return {state:plan.totalCredits>options.availableCredits?"paused_credits" as const:"candidate" as const,plan,estimatedMicroUSD:estimatedUnit*plan.steps.length,shortfall:Math.max(0,plan.totalCredits-options.availableCredits),estimateOnly:true as const,dispatchEnabled:false as const};
 }
 return {state:"no_eligible_provider" as const,estimateOnly:true as const,dispatchEnabled:false as const};
}
