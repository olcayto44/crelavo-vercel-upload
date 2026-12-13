import {createHash} from "node:crypto";
import {trainingPlan,trainingTrigger,steps,maxMicroUsd,trainer} from "@/lib/studio-agent/influencer-training-contract";
import {prepareDataset} from "@/lib/studio-agent/influencer-training-dataset";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit,rateLimitResponse} from "@/lib/security";
import {z} from "zod";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=60;
const table="studio_influencer_training_drafts",jobsTable="studio_influencer_jobs";
async function paidEnabled(db:ReturnType<typeof supabaseAdmin>){if(process.env.CRELAVO_INFLUENCER_PAID_ENABLED!=="1")return false;const p=await db.from("studio_influencer_policy").select("enabled").eq("singleton",true).maybeSingle();return !p.error&&p.data?.enabled===true;}

const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
const allowed=()=>process.env.VERCEL_ENV==="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")==="https://yahegfagwxvixjnybkaw.supabase.co"&&process.env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true";
async function context(req:Request){
 if(!allowed())return null;const token=bearerTokenFromRequest(req);if(!token)return null;
 const db=supabaseAdmin(),a=await db.auth.getUser(token);if(a.error||!a.data.user?.email_confirmed_at)return null;return {db,owner:a.data.user.id};
}
const view=(r:{id:string;name:string;state:string;reference_ids:string[];trigger_phrase:string;archive_bytes:number|null})=>({id:r.id,name:r.name,state:r.state,imageIds:r.reference_ids,trigger:r.trigger_phrase,archiveBytes:r.archive_bytes,steps,trainer,maxProviderMicroUsd:maxMicroUsd});
async function readBody(req:Request){
 const reader=req.body?.getReader();if(!reader)throw Error("body");let size=0;const chunks:Uint8Array[]=[];
 try{for(;;){const x=await reader.read();if(x.done)break;size+=x.value.byteLength;if(size>4096){await reader.cancel();throw Error("size")}chunks.push(x.value)}}finally{reader.releaseLock()}
 return JSON.parse(Buffer.concat(chunks,size).toString("utf8"));
}
const uuid=z.string().uuid();
const action=z.discriminatedUnion("action",[
 trainingPlan.extend({action:z.literal("prepare")}),
 z.strictObject({action:z.literal("delete"),id:uuid,confirmDelete:z.literal(true)}),
 z.strictObject({action:z.literal("train"),id:uuid,draftId:uuid,confirmHold:z.literal(true),confirmProviderTransfer:z.literal(true),credits:z.literal(1000)}),
 z.strictObject({action:z.literal("image"),id:uuid,draftId:uuid,modelId:uuid,prompt:z.string().trim().min(1).max(1000),confirmHold:z.literal(true),confirmProviderTransfer:z.literal(true),credits:z.literal(100)}),
 z.strictObject({action:z.literal("cancel"),id:uuid,confirmCancel:z.literal(true)})
]);
export async function GET(req:Request){try{
 const c=await context(req);if(!c)return reply({ok:false,code:"verified_account_required"},403);
 const l=rateLimit({key:"influencer-dataset-read:"+c.owner,limit:30,windowMs:60000});if(!l.allowed)return rateLimitResponse(l.resetAt);
 const r=await c.db.from(table).select("id,name,state,reference_ids,trigger_phrase,archive_bytes").eq("user_id",c.owner).neq("state","deleted").order("created_at",{ascending:false}).limit(1);if(r.error)throw Error("read");
 const download=new URL(req.url).searchParams.get("download");
 if(download!==null){
  if(!uuid.safeParse(download).success)return reply({ok:false,code:"invalid_job"},400);
  const q=await c.db.from(jobsTable).select("id,artifact_sha,artifact_bytes,artifact_manifest").eq("id",download).eq("user_id",c.owner).eq("kind","image").eq("state","settled").maybeSingle();
  if(q.error||!q.data)return reply({ok:false,code:"image_unavailable"},404);
  const j=q.data,part=j.artifact_manifest?.[0];
  if(!Array.isArray(j.artifact_manifest)||j.artifact_manifest.length!==1||!part||!(/^[a-f0-9]{64}$/.test(j.artifact_sha??""))||part.path!==c.owner+"/influencer-model/"+download+"/00-"+j.artifact_sha+".png"||part.sha256!==j.artifact_sha||part.bytes!==j.artifact_bytes||!Number.isSafeInteger(part.bytes)||part.bytes<1024||part.bytes>8000000)throw Error("delivery_scope");
  const bucket=await c.db.storage.getBucket("studio-private");if(bucket.error||bucket.data?.public!==false)throw Error("delivery_bucket");
  const store=c.db.storage.from("studio-private"),raw=await store.download(part.path);if(raw.error||!raw.data||raw.data.size!==part.bytes||createHash("sha256").update(Buffer.from(await raw.data.arrayBuffer())).digest("hex")!==part.sha256)throw Error("delivery_proof");
  const signed=await store.createSignedUrl(part.path,60,{download:"crelavo-influencer-"+download+".png"});if(signed.error||!signed.data?.signedUrl)throw Error("delivery_sign");
  const u=new URL(signed.data.signedUrl);if(u.origin!=="https://yahegfagwxvixjnybkaw.supabase.co"||u.pathname!=="/storage/v1/object/sign/studio-private/"+part.path||!u.searchParams.get("token"))throw Error("delivery_scope");
  return reply({ok:true,id:download,url:u.href,sha256:part.sha256,spend:false});
 }
 const j=await c.db.from(jobsTable).select("id,draft_id,kind,state,credits,artifact_bytes").eq("user_id",c.owner).order("created_at",{ascending:false}).limit(30);
 if(j.error)throw Error("job_read");
 return reply({ok:true,draft:r.data?.[0]?view(r.data[0]):null,jobs:(j.data??[]).map(x=>({id:x.id,draftId:x.draft_id,kind:x.kind,state:x.state,credits:x.credits,artifactBytes:x.artifact_bytes,downloadEnabled:x.kind==="image"&&x.state==="settled",cancelEnabled:x.state==="reserved"})),trainingEnabled:await paidEnabled(c.db),spend:false});
}catch{return reply({ok:false,code:"training_draft_unavailable"},503)}}
export async function POST(req:Request){try{
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({ok:false,code:"invalid_origin"},403);
 const c=await context(req);if(!c)return reply({ok:false,code:"verified_account_required"},403);
 const l=rateLimit({key:"influencer-dataset-write:"+c.owner,limit:3,windowMs:60000});if(!l.allowed)return rateLimitResponse(l.resetAt);
 let p;try{p=action.parse(await readBody(req))}catch{return reply({ok:false,code:"invalid_training_draft"},400)}
 if(p.action==="delete"){
  const r=await c.db.rpc("studio_influencer_delete_draft",{p_user:c.owner,p_id:p.id});if(r.error||r.data!==true)return reply({ok:false,code:"delete_unconfirmed"},409);
  const path=c.owner+"/influencer-training/"+p.id+"/dataset.zip",store=c.db.storage.from("studio-private");
  const removed=await store.remove([path]);if(removed.error)throw Error("delete");
  return reply({ok:true,draft:null,spend:false});
 }
 if(p.action==="train"||p.action==="image"||p.action==="cancel"){
  if(p.action!=="cancel"&&!await paidEnabled(c.db))return reply({ok:false,code:"training_disabled"},403);
  const args=p.action==="cancel"?{p_user:c.owner,p_id:p.id,p_action:"cancel"}:{p_user:c.owner,p_id:p.id,p_action:"reserve",p_draft:p.draftId,p_kind:p.action,p_model:p.action==="image"?p.modelId:null,p_prompt:p.action==="image"?p.prompt:null};
  const r=await c.db.rpc("studio_influencer_transition",args);if(r.error||!r.data)return reply({ok:false,code:"job_unconfirmed_check_history"},409);
  return reply({ok:true,id:p.id,state:r.data.state,credits:r.data.credits??null,spend:false});
 }
 const prior=await c.db.from(table).select("id,name,state,reference_ids,subject,trigger_phrase,archive_bytes").eq("id",p.id).eq("user_id",c.owner).maybeSingle();if(prior.error)throw Error("prior");
 if(prior.data){if(prior.data.name!==p.name||prior.data.subject!==p.subject||JSON.stringify(prior.data.reference_ids)!==JSON.stringify(p.imageIds))return reply({ok:false,code:"draft_conflict"},409);return reply({ok:true,draft:view(prior.data),spend:false})}
 const inserted=await c.db.from(table).insert({id:p.id,user_id:c.owner,name:p.name,subject:p.subject,reference_ids:p.imageIds,trigger_phrase:trainingTrigger(p.id)}).select("id").single();if(inserted.error||!inserted.data)return reply({ok:false,code:"draft_exists_check_history"},409);
 try{
  const prepared=await prepareDataset(c.db,c.owner,p);
  const result=await c.db.from(table).update({state:"prepared",reference_proofs:prepared.proofs,archive_path:prepared.path,archive_sha:prepared.sha,archive_bytes:prepared.bytes,updated_at:new Date().toISOString()}).eq("id",p.id).eq("user_id",c.owner).eq("state","preparing").select("id,name,state,reference_ids,trigger_phrase,archive_bytes").single();
  if(result.error||!result.data)throw Error("draft_readback");
  return reply({ok:true,draft:view(result.data),trainingEnabled:await paidEnabled(c.db),spend:false});
 }catch{
  await c.db.from(table).update({state:"review",updated_at:new Date().toISOString()}).eq("id",p.id).eq("user_id",c.owner).eq("state","preparing");
  return reply({ok:false,code:"training_dataset_review"},409);
 }
}catch{return reply({ok:false,code:"training_draft_unconfirmed"},503)}}
