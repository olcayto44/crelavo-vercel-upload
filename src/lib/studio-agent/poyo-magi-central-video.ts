import {z} from "zod";
import {MagiStudioDraft,magiStudioPayload,type VerifiedMagiAsset} from "./poyo-magi-full-contract";

// PoYo's documented MAGI-2 text-to-video contract, 2026-11-28.
// Deliberately not wired into the paid runner until its durable job/receipt
// contract and isolated owner-approved canary are reviewed.
export const PoyoMagiInput=z.strictObject({
 model:z.literal("magi-2"),prompt:z.string().trim().min(1).max(15000),
 duration:z.number().int().min(4).max(30),
 aspect:z.enum(["16:9","9:16","1:1","4:3","3:4","21:9"]),
 generateAudio:z.boolean().default(true)
});
export type PoyoMagiInput=z.infer<typeof PoyoMagiInput>;
export function poyoMagiPayload(raw:unknown){
 const v=PoyoMagiInput.parse(raw);
 return {model:v.model,input:{prompt:v.prompt,duration:v.duration,aspect_ratio:v.aspect,generate_audio:v.generateAudio}};
}
export function poyoMagiCost(raw:unknown){
 const v=PoyoMagiInput.parse(raw);
 return {credits:v.duration*16,microUSD:v.duration*80000};
}
const base="https://api.poyo.ai/api/generate";
const taskId=z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
function headers(key:string){
 if(!key.trim())throw Error("provider_key_required");
 return {Authorization:"Bearer "+key,"Content-Type":"application/json"};
}
async function envelope(response:Response){
 if(!response.ok)throw Error("poyo_http_"+response.status);
 const reader=response.body?.getReader();
 if(!reader)throw Error("poyo_empty_response");
 const chunks:Uint8Array[]=[];let size=0;
 try{
  for(;;){const r=await reader.read();if(r.done)break;
   size+=r.value.length;if(size>65536)throw Error("poyo_response_limit");
   chunks.push(r.value);
  }
 }finally{await reader.cancel().catch(()=>{});}
 const body=z.object({code:z.literal(200),data:z.unknown()}).parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
 return body.data;
}
export async function submitPoyoMagi(raw:unknown,key:string,transport:typeof fetch=fetch){
 const payload=poyoMagiPayload(raw);
 // Caller must persist a single-use claim BEFORE calling this method.
 // No automatic retry or fallback on an ambiguous paid submission.
 const r=await transport(base+"/submit",{method:"POST",headers:headers(key),body:JSON.stringify(payload),redirect:"error",signal:AbortSignal.timeout(25000)});
 const data=z.object({task_id:taskId,status:z.string()}).parse(await envelope(r));
 return {provider:"poyo" as const,model:"magi-2" as const,taskId:data.task_id};
}
export async function pollPoyoMagi(rawId:string,key:string,expectedCredits:number,transport:typeof fetch=fetch){
 const id=taskId.parse(rawId);
 if(!Number.isSafeInteger(expectedCredits)||expectedCredits<64||expectedCredits>480||expectedCredits%16!==0)throw Error("poyo_expected_credits");
 const r=await transport(base+"/status/"+encodeURIComponent(id),{method:"GET",headers:headers(key),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
 const data=z.object({task_id:taskId.optional(),status:z.string(),credits_amount:z.number().int().nonnegative().optional(),files:z.array(z.object({file_type:z.string(),file_url:z.string().max(4096)})).max(16).optional()}).parse(await envelope(r));
 if(data.task_id!==undefined&&data.task_id!==id)throw Error("poyo_task_mismatch");
 if(data.status==="failed")return {state:"review" as const,reason:"provider_failed_refund_unverified"};
 if(data.status!=="finished")return {state:"pending" as const,providerStatus:data.status};
 const files=data.files?.filter(f=>f.file_type==="video")??[];
 if(files.length!==1||data.credits_amount!==expectedCredits)return {state:"review" as const,reason:"output_or_receipt_mismatch"};
 const url=new URL(files[0].file_url);
 if(url.protocol!=="https:"||url.username||url.password||url.port)return {state:"review" as const,reason:"invalid_output_url"};
 // Caller must separately validate approved output origin, decode and privately
 // persist the MP4, verify dimensions/duration/audio, then settle the reservation.
 return {state:"output" as const,url:url.href,providerCredits:data.credits_amount};
}

// Generalized scene adapter. This is server-only and has no public route.
// Caller must hold a durable single-use claim, verify all private assets and
// recheck their permissions immediately before the irreversible POST.
export async function submitPoyoStoryboardScene(owner:string,raw:unknown,assets:readonly VerifiedMagiAsset[],origin:string,key:string,transport:typeof fetch=fetch){
 const draft=MagiStudioDraft.parse(raw);
 if(draft.mode==="frames"||draft.aspect!=="16:9"||!draft.generateAudio)throw Error("storyboard_delivery_shape_not_verified");
 const ids=draft.mode==="references"?[...draft.images,...draft.videos,...draft.audio]:[];
 if(assets.length!==ids.length||new Set(ids).size!==ids.length)throw Error("storyboard_reference_set");
 for(const asset of assets){
  const u=new URL(asset.url);
  if(asset.owner!==owner||!ids.includes(asset.id)||u.origin!==origin||u.pathname!=="/storage/v1/object/sign/model-original-quarantine/"+owner+"/"+asset.id+"/original"||!u.searchParams.get("token"))throw Error("storyboard_reference_scope");
 }
 // Match the successfully verified text-only payload contract; seed remains optional.
 const payload=draft.mode==="text"?{model:"magi-2",input:{prompt:draft.prompt,duration:draft.duration,aspect_ratio:draft.aspect,generate_audio:draft.generateAudio,...(draft.seed===undefined?{}:{seed:draft.seed})}}:magiStudioPayload(draft,owner,assets,origin);
 let r:Response;
 try{r=await transport(base+"/submit",{method:"POST",headers:headers(key),body:JSON.stringify(payload),redirect:"error",signal:AbortSignal.timeout(25000)});}catch{throw Error("poyo_submit_transport_unconfirmed")}
 // A successful envelope with a valid task_id is sufficient to poll; do not lose an
 // accepted task solely because the optional status field is absent.
 let body:unknown;
 try{body=await envelope(r)}catch(e){if(e instanceof Error&&/^poyo_http_[1-5][0-9]{2}$/.test(e.message))throw e;throw Error("poyo_submit_envelope_unconfirmed")}
 const parsed=z.object({task_id:taskId,status:z.string().optional()}).safeParse(body);
 if(!parsed.success)throw Error("poyo_submit_task_id_unconfirmed");
 const data=parsed.data;
 return {provider:"poyo" as const,model:"magi-2" as const,taskId:data.task_id};
}
