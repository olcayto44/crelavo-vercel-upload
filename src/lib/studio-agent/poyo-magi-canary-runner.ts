import {z} from "zod";
import {PoyoMagiInput,poyoMagiCost,submitPoyoMagi,pollPoyoMagi} from "./poyo-magi-central-video";
const uuid=z.string().uuid();
const task=z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const claim=z.object({claimed:z.boolean(),state:z.string(),ordinal:z.number().int().optional(),token:uuid.optional(),input:z.unknown().optional()});
const pollClaim=z.object({claimed:z.boolean(),state:z.string(),ordinal:z.number().int().optional(),lease:uuid.optional(),taskId:task.optional(),input:z.unknown().optional()});
type RPC=(name:string,args:Record<string,unknown>)=>Promise<{data:unknown;error:unknown}>;
type Proof={status:"decoded_mp4";sha256:string;byteLength:number;durationSeconds:number;path:string;width:number;height:number;audioVerified:true};
export type PoyoRunnerDeps={enabled:()=>boolean;key:string;rpc:RPC;prepareDelivery:(id:{owner:string;job:string;ordinal:number},url:string,input:z.infer<typeof PoyoMagiInput>)=>Promise<Proof>;transport?:typeof fetch};
async function rpc(d:PoyoRunnerDeps,name:string,args:Record<string,unknown>){const r=await d.rpc(name,args);if(r.error||!r.data)throw Error(name+"_unconfirmed");return r.data;}
function validateCanary(raw:unknown){const v=PoyoMagiInput.parse(raw);if(v.duration!==4||v.aspect!=="16:9"||!v.generateAudio||poyoMagiCost(v).microUSD!==320000)throw Error("poyo_canary_cost_or_shape");return v;}
// The isolated PoYo journal RPCs must exist and enforce owner + approved plan + one task.
// No public route imports this module until the database and delivery gates pass.
export async function poyoCanarySubmit(owner:string,job:string,hash:string,d:PoyoRunnerDeps){
 if(!d.enabled()||!d.key.trim())return {state:"disabled",dispatched:false};
 uuid.parse(owner);uuid.parse(job);if(!/^[a-f0-9]{64}$/.test(hash))throw Error("invalid_hash");
 const c=claim.parse(await rpc(d,"central_poyo_claim",{p_user:owner,p_job:job,p_hash:hash}));
 if(!c.claimed)return {state:c.state,dispatched:false};
 if(c.ordinal!==0||!c.token)throw Error("claim_unconfirmed");
 const args={p_user:owner,p_job:job,p_ordinal:c.ordinal,p_token:c.token};
 try{const v=validateCanary(c.input);if(!d.enabled())throw Error("disabled_after_claim");
  const accepted=await submitPoyoMagi(v,d.key,d.transport);
  await rpc(d,"central_poyo_record_task",{...args,p_task:accepted.taskId});
  return {state:"submitted",dispatched:true};
 }catch{try{await rpc(d,"central_poyo_submission_review",args)}catch{/* retain durable fence */}return {state:"review",dispatched:"unconfirmed" as const};}
}
export async function poyoCanaryPoll(owner:string,job:string,d:PoyoRunnerDeps){
 if(!d.enabled()||!d.key.trim())return {state:"disabled"};
 uuid.parse(owner);uuid.parse(job);
 const c=pollClaim.parse(await rpc(d,"central_poyo_poll_claim",{p_user:owner,p_job:job}));
 if(!c.claimed)return {state:c.state};
 if(c.ordinal!==0||!c.lease||!c.taskId)throw Error("poll_claim_unconfirmed");
 const args={p_user:owner,p_job:job,p_ordinal:c.ordinal,p_lease:c.lease};
 try{
  const v=validateCanary(c.input);
  const result=await pollPoyoMagi(c.taskId,d.key,64,d.transport);
  if(result.state!=="output"){await rpc(d,"central_poyo_poll_finish",{...args,p_outcome:result.state,p_proof:null});return {state:result.state==="pending"?"submitted":"review"};}
  const proof=await d.prepareDelivery({owner,job,ordinal:0},result.url,v);
  if(proof.status!=="decoded_mp4"||proof.width!==1920||proof.height!==1080||!proof.audioVerified||!Number.isFinite(proof.durationSeconds)||Math.abs(proof.durationSeconds-4)>0.5||proof.path!==owner+"/"+job+"/0/"+proof.sha256+".mp4")throw Error("invalid_poyo_delivery");
  return await rpc(d,"central_poyo_poll_finish",{...args,p_outcome:"ready",p_proof:{...proof,providerCredits:result.providerCredits}});
 }catch{try{await rpc(d,"central_poyo_poll_finish",{...args,p_outcome:"review",p_proof:null})}catch{/* never replay paid submission */}return {state:"review"};}
}
