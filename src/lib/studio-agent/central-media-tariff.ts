import {minimumPublishedCreditMicroUSD} from "./stage-commercial-policy";
import {productionCreditCheck} from "./production-credit-policy";
// Candidate commercial minimum, not approved checkout tariff. Cost ceilings
// must be verified against account invoice before an execution can be enabled.
export function centralMediaTariffReview(providerEstimateMicroUSD:number|null,available:number){
 const unit=minimumPublishedCreditMicroUSD();
 if(providerEstimateMicroUSD===null||!Number.isSafeInteger(providerEstimateMicroUSD)||providerEstimateMicroUSD<=0||!Number.isSafeInteger(unit)||unit<=0)return null;
 // Reserve half of published package revenue for platform costs, payment fees,
 // editing, delivery, and margin. No revenue assigned to free/bonus credits.
 const required=Math.ceil(providerEstimateMicroUSD*2/unit);
 if(!Number.isSafeInteger(required)||required<=0||required>100000)return null;
 return {version:"candidate-list-cost-v1",minimumPublishedCreditMicroUSD:unit,estimatedProviderMicroUSD:providerEstimateMicroUSD,minimumCandidateCredits:required,creditCheck:productionCreditCheck(required,available),isApprovedTariff:false,invoiceVerified:false,marginVerified:false};
}
