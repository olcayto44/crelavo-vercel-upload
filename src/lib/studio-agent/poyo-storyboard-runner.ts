import {z} from "zod";
import {MagiStudioDraft,type VerifiedMagiAsset} from "./poyo-magi-full-contract";
import {submitPoyoStoryboardScene,pollPoyoMagi} from "./poyo-magi-central-video";
import {verifiedVideoPath} from "./central-video-delivery";
const derivedFrame=z.strictObject({id:z.string().uuid(),sha256:z.string().regex(/^[a-f0-9]{64}$/),sourceVideoHash:z.string().regex(/^[a-f0-9]{64}$/),bytes:z.number().int().min(32).max(2000000),width:z.literal(1920),height:z.literal(1080),path:z.string()});
const uuid=z.string().uuid(),hash=z.string().regex(/^[a-f0-9]{64}$/),task=z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const claim=z.object({claimed:z.boolean(),state:z.string(),ordinal:z.number().int().min(0).max(19).optional(),token:uuid.optional(),sceneHash:hash.optional()});
const poll=z.object({claimed:z.boolean(),state:z.string(),ordinal:z.number().int().min(0).max(19).optional(),lease:uuid.optional(),taskId:task.optional(),duration:z.number().int().min(4).max(30).optional()});
const proofSchema=z.strictObject({status:z.literal("decoded_mp4"),sha256:hash,byteLength:z.number().int().min(32).max(50_000_000),durationSeconds:z.number().positive().max(30.5),width:z.literal(1920),height:z.literal(1080),path:z.string(),audioVerified:z.literal(true),providerCredits:z.number().int().positive()});
type Proof=z.infer<typeof proofSchema>;
type RPC=(name:string,args:Record<string,unknown>)=>Promise<{data:unknown;error:unknown}>;
export type StoryboardRunnerDeps={
 enabled:()=>boolean;key:string;origin:string;rpc:RPC;transport?:typeof fetch;
 // Resolve from immutable scene, verified previous delivery and current permissions.
 // Must not accept client-supplied URLs, hashes or claims.
 prepare:(owner:string,job:string,ordinal:number,sceneHash:string)=>Promise<{draft:unknown;assets:readonly VerifiedMagiAsset[];sceneHash:string}>;
 // A durable authorization check after all network/asset preflight and before POST.
 authorize:(owner:string,job:string,ordinal:number,token:string,sceneHash:string)=>Promise<boolean>;
 storeFrame:(owner:string,job:string,proof:Proof)=>Promise<z.infer<typeof derivedFrame>>;
 deliver:(identity:{owner:string;job:string;ordinal:number},url:string,expected:{duration:number;aspect:"16:9";generateAudio:true;providerCredits:number})=>Promise<Proof>;
};
async function rpc(d:StoryboardRunnerDeps,name:string,args:Record<string,unknown>){const r=await d.rpc(name,args);if(r.error||!r.data)throw Error(name+"_unconfirmed");return r.data;}
// This module is not mounted by a public route. Database journal and explicit
// release gate must exist before real transport may be supplied.
export async function storyboardSubmit(owner:string,job:string,planHash:string,d:StoryboardRunnerDeps){
 uuid.parse(owner);uuid.parse(job);hash.parse(planHash);
 if(!d.enabled()||!d.key.trim())return {state:"disabled",dispatched:false};
 const c=claim.parse(await rpc(d,"central_storyboard_claim",{p_user:owner,p_job:job,p_hash:planHash}));
 if(!c.claimed)return {state:c.state,dispatched:false};
 if(c.ordinal===undefined||!c.token||!c.sceneHash)throw Error("storyboard_claim_invalid");
 const args={p_user:owner,p_job:job,p_ordinal:c.ordinal,p_token:c.token};
 let attempted=false,acceptedTask:string|undefined;
 try{
  const p=await d.prepare(owner,job,c.ordinal,c.sceneHash),draft=MagiStudioDraft.parse(p.draft);
  if(p.sceneHash!==c.sceneHash||draft.mode==="frames"||draft.aspect!=="16:9"||draft.generateAudio!==true||!d.enabled())throw Error("storyboard_preflight");
  if(!await d.authorize(owner,job,c.ordinal,c.token,c.sceneHash)||!d.enabled())throw Error("storyboard_authorization");
  attempted=true;
  const accepted=await submitPoyoStoryboardScene(owner,draft,p.assets,d.origin,d.key,d.transport);
  acceptedTask=accepted.taskId;
  await rpc(d,"central_storyboard_record_task",{...args,p_task:acceptedTask});
  return {state:"submitted",dispatched:true};
 }catch(e){
  const code=e instanceof Error?e.message:"";
  const safeCode=/^poyo_http_[1-5][0-9]{2}$/.test(code)||["poyo_submit_transport_unconfirmed","poyo_submit_envelope_unconfirmed","poyo_submit_task_id_unconfirmed","central_storyboard_record_task_unconfirmed","storyboard_preflight","storyboard_authorization","storyboard_reference_set","storyboard_reference_scope","storyboard_delivery_shape_not_verified"].includes(code)?code:"storyboard_unknown_error";
  // Internal logs deliberately omit payloads, credentials, signed URLs and user identifiers.
  console.warn("[storyboard-submit]",JSON.stringify({ordinal:c.ordinal,attempted,code:safeCode,...(acceptedTask?{acceptedTaskId:acceptedTask}:{})}));
  // A timeout after POST is never treated as a free rejection or automatically retried.
  try{await rpc(d,attempted?"central_storyboard_submission_review":"central_storyboard_release_unsubmitted",args)}catch{/* preserve durable claim for review */}
  return {state:attempted?"review":"not_dispatched",dispatched:attempted?"unconfirmed" as const:false};
 }
}
export async function storyboardPoll(owner:string,job:string,d:StoryboardRunnerDeps){
 uuid.parse(owner);uuid.parse(job);
 if(!d.enabled()||!d.key.trim())return {state:"disabled"};
 const c=poll.parse(await rpc(d,"central_storyboard_poll_claim",{p_user:owner,p_job:job}));
 if(!c.claimed)return {state:c.state};
 if(c.ordinal===undefined||!c.lease||!c.taskId||!c.duration)throw Error("storyboard_poll_claim_invalid");
 const args={p_user:owner,p_job:job,p_ordinal:c.ordinal,p_lease:c.lease};
 try{
  const expected={duration:c.duration,aspect:"16:9" as const,generateAudio:true as const,providerCredits:c.duration*16};
  const result=await pollPoyoMagi(c.taskId,d.key,expected.providerCredits,d.transport);
  if(result.state!=="output"){await rpc(d,"central_storyboard_poll_finish",{...args,p_outcome:result.state,p_proof:null});return {state:result.state==="pending"?"submitted":"review"}}
  const proof=proofSchema.parse(await d.deliver({owner,job,ordinal:c.ordinal},result.url,expected));
  if(proof.path!==verifiedVideoPath({owner,job,ordinal:c.ordinal},proof.sha256)||Math.abs(proof.durationSeconds-c.duration)>0.5||proof.providerCredits!==expected.providerCredits)throw Error("storyboard_delivery_invalid");
  const frame=c.ordinal===0?derivedFrame.parse(await d.storeFrame(owner,job,proof)):undefined;
  if(frame&&(frame.sourceVideoHash!==proof.sha256||frame.path!==owner+"/"+frame.id+"/original"))throw Error("storyboard_frame_scope");
  return await rpc(d,"central_storyboard_poll_finish",{...args,p_outcome:"ready",p_proof:{...proof,...(frame?{frame}:{})}});
 }catch{try{await rpc(d,"central_storyboard_poll_finish",{...args,p_outcome:"review",p_proof:null})}catch{/* no repeat POST */}return {state:"review"}}
}
