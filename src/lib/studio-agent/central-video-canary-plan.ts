import {createHash} from "node:crypto";
import {z} from "zod";
import {RunwayVideoInput} from "./runway-central-video";
import {centralMediaTariffReview} from "./central-media-tariff";
const uuid=z.string().uuid();
export const VideoCanaryDraft=z.strictObject({jobId:uuid,title:z.string().trim().min(1).max(160),input:RunwayVideoInput,autoResume:z.boolean()});
export function videoCanaryPlan(raw:unknown,owner:string,jobId:string,maximumMicroUSD:number,available:number){
 const draft=VideoCanaryDraft.parse(raw);uuid.parse(owner);uuid.parse(jobId);
 if(draft.jobId!==jobId)throw Error("canary_job_not_allowed");
 const estimated=draft.input.duration*120000;
 if(!Number.isSafeInteger(maximumMicroUSD)||maximumMicroUSD<=0||maximumMicroUSD>1200000||estimated>maximumMicroUSD)throw Error("canary_cost_limit");
 const price=centralMediaTariffReview(estimated,available);if(!price)throw Error("tariff_unavailable");
 const plan={owner,jobId,title:draft.title,category:"video",tariffVersion:"central-runway-v1",autoResume:draft.autoResume,provider:"runway",model:"gen4.5",steps:[{operation:"video_generate",input:draft.input,credits:price.minimumCandidateCredits}],totalCredits:price.minimumCandidateCredits,estimatedProviderMicroUSD:estimated};
 return {...plan,planHash:createHash("sha256").update(JSON.stringify(plan)).digest("hex"),creditCheck:price.creditCheck,testOnly:true as const,customerTariffApproved:false as const};
}
