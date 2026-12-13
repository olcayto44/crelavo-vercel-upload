import {trainingPlan,trainingTrigger,steps,maxMicroUsd,trainer} from "@/lib/studio-agent/influencer-training-contract";
import {prepareDataset} from "@/lib/studio-agent/influencer-training-dataset";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit,rateLimitResponse} from "@/lib/security";
import {z} from "zod";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=60;
const table="studio_influencer_training_drafts";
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
const action=z.discriminatedUnion("action",[trainingPlan.extend({action:z.literal("prepare")}),z.strictObject({action:z.literal("delete"),id:z.string().uuid(),confirmDelete:z.literal(true)})]);
export async function GET(req:Request){try{
 const c=await context(req);if(!c)return reply({ok:false,code:"verified_account_required"},403);
 const l=rateLimit({key:"influencer-dataset-read:"+c.owner,limit:30,windowMs:60000});if(!l.allowed)return rateLimitResponse(l.resetAt);
 const r=await c.db.from(table).select("id,name,state,reference_ids,trigger_phrase,archive_bytes").eq("user_id",c.owner).neq("state","deleted").order("created_at",{ascending:false}).limit(1);if(r.error)throw Error("read");
 return reply({ok:true,draft:r.data?.[0]?view(r.data[0]):null,trainingEnabled:false,spend:false});
}catch{return reply({ok:false,code:"training_draft_unavailable"},503)}}
export async function POST(req:Request){try{
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({ok:false,code:"invalid_origin"},403);
 const c=await context(req);if(!c)return reply({ok:false,code:"verified_account_required"},403);
 const l=rateLimit({key:"influencer-dataset-write:"+c.owner,limit:3,windowMs:60000});if(!l.allowed)return rateLimitResponse(l.resetAt);
 let p;try{p=action.parse(await readBody(req))}catch{return reply({ok:false,code:"invalid_training_draft"},400)}
 if(p.action==="delete"){
  const r=await c.db.from(table).select("id,state,updated_at").eq("id",p.id).eq("user_id",c.owner).maybeSingle();if(r.error||!r.data||!["prepared","review"].includes(r.data.state))return reply({ok:false,code:"delete_unconfirmed"},409);
  const path=c.owner+"/influencer-training/"+p.id+"/dataset.zip",store=c.db.storage.from("studio-private");
  const removed=await store.remove([path]);if(removed.error)throw Error("delete");
  const u=await c.db.from(table).update({state:"deleted",reference_proofs:null,archive_path:null,archive_sha:null,archive_bytes:null,updated_at:new Date().toISOString()}).eq("id",p.id).eq("user_id",c.owner).eq("state",r.data.state).eq("updated_at",r.data.updated_at).select("id").maybeSingle();if(u.error||!u.data)throw Error("delete");
  return reply({ok:true,draft:null,spend:false});
 }
 const prior=await c.db.from(table).select("id,name,state,reference_ids,subject,trigger_phrase,archive_bytes").eq("id",p.id).eq("user_id",c.owner).maybeSingle();if(prior.error)throw Error("prior");
 if(prior.data){if(prior.data.name!==p.name||prior.data.subject!==p.subject||JSON.stringify(prior.data.reference_ids)!==JSON.stringify(p.imageIds))return reply({ok:false,code:"draft_conflict"},409);return reply({ok:true,draft:view(prior.data),spend:false})}
 const inserted=await c.db.from(table).insert({id:p.id,user_id:c.owner,name:p.name,subject:p.subject,reference_ids:p.imageIds,trigger_phrase:trainingTrigger(p.id)}).select("id").single();if(inserted.error||!inserted.data)return reply({ok:false,code:"draft_exists_check_history"},409);
 try{
  const prepared=await prepareDataset(c.db,c.owner,p);
  const result=await c.db.from(table).update({state:"prepared",reference_proofs:prepared.proofs,archive_path:prepared.path,archive_sha:prepared.sha,archive_bytes:prepared.bytes,updated_at:new Date().toISOString()}).eq("id",p.id).eq("user_id",c.owner).eq("state","preparing").select("id,name,state,reference_ids,trigger_phrase,archive_bytes").single();
  if(result.error||!result.data)throw Error("draft_readback");
  return reply({ok:true,draft:view(result.data),trainingEnabled:false,spend:false});
 }catch{
  await c.db.from(table).update({state:"review",updated_at:new Date().toISOString()}).eq("id",p.id).eq("user_id",c.owner).eq("state","preparing");
  return reply({ok:false,code:"training_dataset_review"},409);
 }
}catch{return reply({ok:false,code:"training_draft_unconfirmed"},503)}}
