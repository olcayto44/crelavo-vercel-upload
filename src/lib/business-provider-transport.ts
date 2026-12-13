import {studioReferenceTransferPlan,buildStudioReferenceTransferPayload} from "./studio-agent/studio-video-reference-transfer";
import {prepareStudioVideoAttempt,prepareStudioAudioSubmission} from "./studio-agent/studio-video-attempt";
import {prepareBusinessVideoAttempt,observeBusinessVideoSubmission,observeBusinessVideoStatus} from "./business-video-attempt-contract";
import {poyoStatusUrl,readPoyoVideoCandidate} from "./model-poyo-task-contract";
import {generateSingleMinimaxImage} from "./studio-agent/image-provider";
import {referenceProductionPlan,prepareReferenceImageEdit,verifyReferenceEditResult,prepareReferenceVideo} from "./business-reference-production";
import {createHash} from "node:crypto";
type Transport=typeof fetch;
type Claim=(hash:string)=>Promise<boolean>;
async function boundedJson(response:Response){
 const reader=response.body?.getReader();if(!reader)throw Error("missing_response");
 const chunks:Uint8Array[]=[];let length=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>20*1024*1024)throw Error("response_limit");chunks.push(value)}}finally{await reader.cancel().catch(()=>{})}
 return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
// Low-level worker adapters require an injected transport and a durable atomic claim.
// No browser or admin endpoint is allowed to call these directly.
// A false or ambiguous claim must never result in a provider request.
async function claimOnce(claim:Claim,hash:string){if(await claim(hash)!==true)throw Error("provider_attempt_not_claimed")}
async function sendPoyo(payload:{url:string;body:unknown},hash:string,key:string,claim:Claim,transport:Transport){
 if(payload.url!=="https://api.poyo.ai/api/generate/submit"||!key.trim())throw Error("provider_not_configured");
 await claimOnce(claim,hash);
 try{
 const r=await transport(payload.url,{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify(payload.body),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(25000)});
 if(!r.ok)return observeBusinessVideoSubmission(null);
 return observeBusinessVideoSubmission(await boundedJson(r));
 }catch{return observeBusinessVideoSubmission(null)}
}
export async function submitTextVideoOnce(owner:string,raw:unknown,key:string,claim:Claim,transport:Transport){
 const a=prepareBusinessVideoAttempt(owner,raw);
 return sendPoyo(a.payload,a.requestHash,key,claim,transport);
}
export async function pollOriginalVideoResult(taskId:string,key:string,transport:Transport){
 if(!key.trim())throw Error("provider_not_configured");
 const url=poyoStatusUrl(taskId);
 try{const r=await transport(url,{method:"GET",headers:{Authorization:"Bearer "+key},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(20000)});
 const raw=r.ok?await boundedJson(r):null;
 const observation=observeBusinessVideoStatus(raw,taskId);
 const candidate="providerState" in observation&&observation.providerState==="finished"?readPoyoVideoCandidate(raw,taskId):null;
 return {observation,candidate};
 }catch{return {observation:observeBusinessVideoStatus(null,taskId),candidate:null}}
}
export async function submitReferenceVideoOnce(raw:unknown,urls:string[],origin:string,key:string,claim:Claim,transport:Transport){
 const plan=referenceProductionPlan(raw),payload=prepareReferenceVideo(plan,urls,origin);
 const hash=createHash("sha256").update(JSON.stringify({planHash:plan.planHash,payload:payload.body})).digest("hex");
 return sendPoyo(payload,hash,key,claim,transport);
}
export async function submitTextImageOnce(raw:unknown,approvedHash:string,key:string,claim:Claim,transport:Transport){
 if(!/^[a-f0-9]{64}$/.test(approvedHash)||!key.trim())throw Error("image_attempt_unverified");
 await claimOnce(claim,approvedHash);
 return generateSingleMinimaxImage(raw,key,transport);
}
export async function submitReferenceImageOnce(raw:unknown,files:Buffer[],key:string,claim:Claim,transport:Transport){
 const plan=referenceProductionPlan(raw),request=await prepareReferenceImageEdit(plan,files);
 if(!key.trim())throw Error("provider_not_configured");
 await claimOnce(claim,plan.planHash);
 try{
 const r=await transport(request.url,{method:"POST",headers:{Authorization:"Bearer "+key},body:request.body,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(90000)});
 const id=r.headers.get("x-request-id");
 if(!r.ok||!id||!/^req_[A-Za-z0-9_-]{3,156}$/.test(id))throw Error("image_receipt_unverified");
 const proof=await verifyReferenceEditResult(await boundedJson(r),plan);
 return {state:"artifact_review" as const,providerRequestId:id,...proof,mayResubmit:false as const,deliveryVerified:false as const};
 }catch{return {state:"reconciliation_required" as const,mayResubmit:false as const,deliveryVerified:false as const}}
}

export async function pollOriginalVideo(taskId:string,key:string,transport:Transport){return (await pollOriginalVideoResult(taskId,key,transport)).observation;}

// Same transport, separate wallet and request identity; never uses Business entitlement RPCs.
export async function submitStudioVideoOnce(raw:unknown,key:string,claim:Claim,transport:Transport){
 const a=prepareStudioVideoAttempt(raw);return sendPoyo(a.payload,a.requestHash,key,claim,transport);
}

// Rebuild the exact approved reference payload. The stable request hash excludes expiring URL tokens.
export async function submitStudioReferenceOnce(raw:unknown,urls:string[],expectedHash:string,key:string,claim:Claim,transport:Transport){
 const p=studioReferenceTransferPlan(raw),payload=buildStudioReferenceTransferPayload(p,urls);
 const hash=createHash("sha256").update(JSON.stringify({version:"studio-video-reference-request-v1",planHash:p.planHash})).digest("hex");
 if(hash!==expectedHash)throw Error("reference_request_unverified");
 return sendPoyo(payload,hash,key,claim,transport);
}

export async function submitStudioAudioOnce(raw:unknown,ref:import("./studio-agent/magi-audio-reference").MagiAudioReference,url:string,key:string,claim:Claim,transport:Transport){const a=prepareStudioAudioSubmission(raw,ref,url);return sendPoyo(a.payload,a.requestHash,key,claim,transport)}
