import {createHash} from "node:crypto";
import {z} from "zod";
import {preparePoyoMagi,readPoyoCreated,readPoyoStatus,estimatePoyoMagi} from "./model-poyo-task-contract";
import {centralVideoQuote} from "./studio-agent/central-video-policy";
const schema=z.strictObject({prompt:z.string().trim().min(10).max(1500),duration:z.number().int().min(5).max(30),aspect:z.enum(["16:9","9:16","1:1"])});
const hash=(v:unknown)=>createHash("sha256").update(JSON.stringify(v)).digest("hex");
// Pure preparation and parsing for an already reserved job. Never sends a network request.
// The paid adapter is intentionally unavailable until commercial approval and settlement are verified.
export function prepareBusinessVideoAttempt(owner:string,raw:unknown){
 const input=schema.parse(raw);
 const q=centralVideoQuote({modelId:"magi-2",packId:"controlled_1080p_video_test",...input},owner,0,{});
 const estimate=estimatePoyoMagi(input.duration);
 if(!estimate||q.providerCostMicroUSD!==estimate.estimatedMicroUsd)throw Error("creative_tariff_changed");
 const payload=preparePoyoMagi({mode:"text",prompt:input.prompt,duration:input.duration,ratio:input.aspect,audio:true,assets:[]},"https://crelavo.com");
 return {payload,requestHash:hash({version:"business-poyo-v1",owner,planHash:q.planHash,payload}),estimateMicroUSD:estimate.estimatedMicroUsd,providerCredits:estimate.providerCredits,dispatchEnabled:false as const};
}
export function observeBusinessVideoSubmission(raw:unknown){
 try{return {observation:"accepted" as const,taskId:readPoyoCreated(raw),mayResubmit:false as const};}
 catch{return {observation:"submission_unknown" as const,taskId:null,mayResubmit:false as const};}
}
export function observeBusinessVideoStatus(raw:unknown,taskId:string){
 try{
 const s=readPoyoStatus(raw,taskId);
 return {observation:s.state==="pending"?"poll_original_task" as const:"terminal_review" as const,taskId,providerState:s.providerState,reportedCredits:s.reportedCredits,videoCandidateCount:s.videoCandidateCount,mayResubmit:false as const,deliveryVerified:false as const,settlementVerified:false as const};
 }catch{return {observation:"status_unknown" as const,taskId,mayResubmit:false as const,deliveryVerified:false as const,settlementVerified:false as const};}
}
