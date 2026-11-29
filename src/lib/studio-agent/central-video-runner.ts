import {z} from "zod";
import {RunwayVideoInput,submitRunwayVideo,pollRunwayVideo} from "./runway-central-video";
const uuid=z.string().uuid();
const claim=z.object({claimed:z.boolean(),state:z.string(),ordinal:z.number().int().min(0).max(99).optional(),token:uuid.optional(),input:z.unknown().optional(),credits:z.number().int().positive().optional()});
const pollClaim=z.object({claimed:z.boolean(),state:z.string(),ordinal:z.number().int().min(0).max(99).optional(),lease:uuid.optional(),taskId:uuid.optional(),input:z.unknown().optional()});
type RPC=(name:string,args:Record<string,unknown>)=>Promise<{data:unknown;error:unknown}>;
export type VideoRunnerDeps={enabled:()=>boolean;key:string;rpc:RPC;prepareDelivery:(id:{owner:string;job:string;ordinal:number},url:string,input:z.infer<typeof RunwayVideoInput>)=>Promise<unknown>;transport?:typeof fetch};
async function rpc(d:VideoRunnerDeps,name:string,args:Record<string,unknown>){const r=await d.rpc(name,args);if(r.error||!r.data)throw Error(name+"_unconfirmed");return r.data;}
export async function centralVideoSubmit(owner:string,job:string,hash:string,d:VideoRunnerDeps){
 if(!d.enabled())return {state:"disabled",dispatched:false};uuid.parse(owner);uuid.parse(job);if(!/^[a-f0-9]{64}$/.test(hash))throw Error("invalid_hash");
 const c=claim.parse(await rpc(d,"central_video_claim",{p_user:owner,p_job:job,p_hash:hash}));
 if(!c.claimed)return {state:c.state,dispatched:false};
 if(c.ordinal===undefined||!c.token)throw Error("claim_unconfirmed");
 const args={p_user:owner,p_job:job,p_ordinal:c.ordinal,p_token:c.token};
 try{const input=RunwayVideoInput.parse(c.input);
  if(!d.enabled()||!d.key.trim())throw Error("disabled_after_claim");
  const accepted=await submitRunwayVideo(input,d.key,job,d.transport);
  await rpc(d,"central_video_record_task",{...args,p_task:accepted.taskId});
  return {state:"submitted",dispatched:true};
 }catch{try{await rpc(d,"central_video_submission_review",args)}catch{/* persisted submitting remains fenced; no replay */}return {state:"review",dispatched:"unconfirmed" as const};}
}
export async function centralVideoPoll(owner:string,job:string,d:VideoRunnerDeps){
 if(!d.enabled())return {state:"disabled"};uuid.parse(owner);uuid.parse(job);
 const c=pollClaim.parse(await rpc(d,"central_video_poll_claim",{p_user:owner,p_job:job}));
 if(!c.claimed)return {state:c.state};
 if(c.ordinal===undefined||!c.lease||!c.taskId)throw Error("poll_claim_unconfirmed");
 const args={p_user:owner,p_job:job,p_ordinal:c.ordinal,p_lease:c.lease};
 try{const input=RunwayVideoInput.parse(c.input);
  const result=await pollRunwayVideo(c.taskId,d.key,d.transport);
  if(result.state==="pending"){await rpc(d,"central_video_poll_finish",{...args,p_outcome:"pending",p_proof:null});return {state:"submitted"};}
  if(result.state==="review"){await rpc(d,"central_video_poll_finish",{...args,p_outcome:"review",p_proof:null});return {state:"review"};}
  const proof=await d.prepareDelivery({owner,job,ordinal:c.ordinal},result.url,input);
  return await rpc(d,"central_video_poll_finish",{...args,p_outcome:"ready",p_proof:proof});
 }catch{try{await rpc(d,"central_video_poll_finish",{...args,p_outcome:"review",p_proof:null})}catch{/* no new submission */}return {state:"review"};}
}
