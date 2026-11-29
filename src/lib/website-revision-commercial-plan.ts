import {createHash} from "node:crypto";
import {z} from "zod";
import {paidRevisionQuote,type prepareWebsiteRevisionContext} from "./website-paid-revision";
import {centralMediaTariffReview} from "./studio-agent/central-media-tariff";
// Candidate tariff only. Do not use this quote to reserve credits or dispatch.
export function websiteRevisionCommercialPlan(context:ReturnType<typeof prepareWebsiteRevisionContext>,instruction:string,owner:string,available:number){
 z.string().uuid().parse(owner);
 if(!Number.isSafeInteger(available)||available<0)throw Error("credit_policy_unavailable");
 const quote=paidRevisionQuote(context,instruction);
 const candidate=centralMediaTariffReview(quote.maximumMicroUSD,available);
 if(!candidate)throw Error("revision_tariff_unavailable");
 const {minimumCandidateCredits,minimumPublishedCreditMicroUSD,creditCheck}=candidate;
 const planHash=createHash("sha256").update(JSON.stringify({version:"website-revision-candidate-v1",owner,quoteHash:quote.quoteHash,minimumCandidateCredits,minimumPublishedCreditMicroUSD})).digest("hex");
 return {planHash,quoteHash:quote.quoteHash,designVersion:context.version,model:quote.model,maximumProviderMicroUSD:quote.maximumMicroUSD,minimumCandidateCredits,minimumPublishedCreditMicroUSD,creditCheck,tariffVersion:"website-revision-candidate-v1" as const,approvedTariff:false as const,invoiceVerified:false as const,dispatchEnabled:false as const,chargeEnabled:false as const};
}
