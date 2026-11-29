import {createHash} from "node:crypto";
import {z} from "zod";
import {PoyoMagiInput,poyoMagiCost} from "./poyo-magi-central-video";
import {centralMediaTariffReview} from "./central-media-tariff";
const uuid=z.string().uuid();
export const PoyoMagiCanaryDraft=z.strictObject({
 jobId:uuid,title:z.string().trim().min(1).max(160),input:PoyoMagiInput,
 autoResume:z.literal(false)
});
// Planning only. No provider call, debit, public route or automatic fallback.
export function poyoMagiCanaryPlan(raw:unknown,owner:string,allowedJobId:string,maximumMicroUSD:number,available:number){
 const draft=PoyoMagiCanaryDraft.parse(raw);
 uuid.parse(owner);uuid.parse(allowedJobId);
 if(draft.jobId!==allowedJobId)throw Error("canary_job_not_allowed");
 if(draft.input.duration!==4||draft.input.aspect!=="16:9"||!draft.input.generateAudio)throw Error("magi_first_canary_shape");
 const cost=poyoMagiCost(draft.input);
 if(!Number.isSafeInteger(maximumMicroUSD)||maximumMicroUSD!==320000||cost.microUSD>maximumMicroUSD)throw Error("canary_cost_limit");
 const tariff=centralMediaTariffReview(cost.microUSD,available);
 if(!tariff)throw Error("tariff_unavailable");
 const plan={owner,jobId:draft.jobId,title:draft.title,category:"video",tariffVersion:"central-poyo-magi-canary-v1",provider:"poyo",model:"magi-2",autoResume:false,steps:[{operation:"video_generate",input:draft.input,credits:tariff.minimumCandidateCredits}],totalCredits:tariff.minimumCandidateCredits,estimatedProviderMicroUSD:cost.microUSD,expectedProviderCredits:cost.credits};
 return {...plan,planHash:createHash("sha256").update(JSON.stringify(plan)).digest("hex"),creditCheck:tariff.creditCheck,testOnly:true as const,customerTariffApproved:false as const,dispatchEnabled:false as const};
}
