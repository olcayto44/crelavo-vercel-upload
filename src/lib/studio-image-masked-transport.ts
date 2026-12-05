import {createHash} from "node:crypto";
import {z} from "zod";
import {prepareExactMaskedStabilityForm} from "./studio-image-full-resolution-stability";
import {inspectMaskedImageChange} from "./studio-image-masked-quality";
const sha=z.string().regex(/^[a-f0-9]{64}$/),uuid=z.string().uuid();
const hash=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
const limit=12582912;
const spec=z.strictObject({owner:uuid,jobId:uuid,quoteHash:sha,operation:z.enum(["erase_object","inpaint"]),prompt:z.string().max(1000),sourceSha256:sha,maskSha256:sha,width:z.number().int().min(64).max(4096),height:z.number().int().min(64).max(4096),maximumProviderMicroUSD:z.number().int().min(50000).max(1000000)});
async function boundedBody(r:Response,max:number){
 const declared=r.headers.get("content-length");
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>max))throw Error("response_size");
 const reader=r.body?.getReader();if(!reader)throw Error("response_missing");
 const parts:Buffer[]=[];let n=0;
 try{for(;;){const p=await reader.read();if(p.done)break;n+=p.value.length;if(n>max)throw Error("response_size");parts.push(Buffer.from(p.value));}}finally{await reader.cancel().catch(()=>{});}
 return Buffer.concat(parts);
}
// Read-only provider connectivity; account balance is not request-specific billing evidence.
export async function inspectStabilityBalance(key:string,transport:typeof fetch=fetch){
 const credential=key.trim();
 if(!credential)return {state:"key_missing",sufficientForOneEdit:false,actualCostVerified:false as const};
 if(credential.length>4096||/[^\x21-\x7e]/.test(credential))return {state:"key_invalid",sufficientForOneEdit:false,actualCostVerified:false as const};
 try{
 const r=await transport("https://api.stability.ai/v1/user/balance",{method:"GET",headers:{Authorization:"Bearer "+credential,Accept:"application/json"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
 if(!r.ok){await r.body?.cancel().catch(()=>{});return {state:"http_"+r.status,sufficientForOneEdit:false,actualCostVerified:false as const};}
 const p=z.object({credits:z.number().finite().nonnegative()}).parse(JSON.parse((await boundedBody(r,16384)).toString("utf8")));
 return {state:"balance_read",sufficientForOneEdit:p.credits>=5,actualCostVerified:false as const};
 }catch{return {state:"balance_unconfirmed",sufficientForOneEdit:false,actualCostVerified:false as const};}
}
// Transport contract rehearsal. Only injected test transport is accepted; no production caller.
export async function rehearseMaskedStabilityResponse(raw:unknown,source:Buffer,mask:Buffer,transport:typeof fetch){
 const v=spec.parse(raw),p=await prepareExactMaskedStabilityForm({operation:v.operation,prompt:v.prompt,sourceSha256:v.sourceSha256,maskSha256:v.maskSha256,width:v.width,height:v.height},source,mask);
 if(transport===fetch)throw Error("live_dispatch_disabled");
 let requestId:string|undefined;
 try{
 const r=await transport(p.url,{method:"POST",headers:{Authorization:"Bearer synthetic-fixture-only",Accept:"image/*"},body:p.form,redirect:"error",signal:AbortSignal.timeout(90000)});
 const id=r.headers.get("x-request-id")??r.headers.get("request-id")??r.headers.get("x-stability-request-id");
 if(id&&/^[A-Za-z0-9_-]{8,160}$/.test(id))requestId=id;
 if(r.status!==200||!requestId||r.headers.get("finish-reason")!=="SUCCESS"||r.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="image/png"){
 await r.body?.cancel().catch(()=>{});return {state:"response_review_required",code:"http_"+r.status,providerRequestId:requestId,actualCostVerified:false as const,settlementReady:false as const,deliveryEnabled:false as const};
 }
 const bytes=await boundedBody(r,limit),digest=hash(bytes),review=await inspectMaskedImageChange({sourceSha256:v.sourceSha256,maskSha256:v.maskSha256,outputSha256:digest,width:v.width,height:v.height},source,mask,bytes);
 return {state:"synthetic_artifact_review",bytes,receipt:{owner:v.owner,jobId:v.jobId,quoteHash:v.quoteHash,provider:"stability",model:p.model,providerRequestId:requestId,sha256:digest,byteSize:bytes.length,width:v.width,height:v.height,costState:"pending_reconciliation"},review,actualCostVerified:false as const,settlementReady:false as const,deliveryEnabled:false as const};
 }catch{return {state:"response_review_required",code:"outcome_unconfirmed",providerRequestId:requestId,actualCostVerified:false as const,settlementReady:false as const,deliveryEnabled:false as const};}
}
