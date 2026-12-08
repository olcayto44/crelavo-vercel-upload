// Isolated worker adapter: durable claim before provider POST, original-task observation after it.
// No scheduled invocation or release creation here. Never settle a wallet from these observations.
import type {SupabaseClient} from "@supabase/supabase-js";
import {createHash} from "node:crypto";
import {z} from "zod";
import {prepareSpecialEditAttempt,submitSpecialEditOnce,pollSpecialEditOriginal} from "./studio-video-edit-special-transport.ts";
const uuid=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/),origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const jobSchema=z.object({id:uuid,user_id:uuid,project_id:uuid,asset_id:uuid,operation:z.enum(["enhance","background","object","subtitles"]),request_hash:sha,source_sha256:sha,state:z.string(),provider_task_id:uuid.nullable(),max_micro_usd:z.number().int().min(1).max(500000),operator_approved:z.boolean(),release_expires_at:z.string()});
type Job=z.infer<typeof jobSchema>;
function guard(env:Record<string,string|undefined>){
 if(env.VERCEL_ENV==="production"||env.SUPABASE_URL!==origin||env.STUDIO_SPECIAL_EDIT_ISOLATED_PROVIDER_ENABLED!=="1")throw Error("SPECIAL_WORKER_DISABLED");
}
async function job(db:SupabaseClient,id:string){
 const r=await db.from("studio_special_edit_attempts").select("*").eq("id",uuid.parse(id)).single();
 if(r.error)throw Error("SPECIAL_WORKER_JOB_REQUIRED");return jobSchema.parse(r.data);
}
async function observe(db:SupabaseClient,j:Job,state:string,task:string|null){
 const r=await db.rpc("studio_special_edit_observe",{p_id:j.id,p_hash:j.request_hash,p_state:state,p_task:task});
 if(r.error||r.data!==true)throw Error("SPECIAL_WORKER_OBSERVATION_UNCONFIRMED");
}
export async function dispatchPreparedSpecialEdit(db:SupabaseClient,id:string,sourceUrl:string,key:string,options:{chunkIndex?:number;mask?:string;replacement?:string}={},env=process.env,send:typeof fetch=fetch){
 guard(env);const j=await job(db,id),expiry=Date.parse(j.release_expires_at);
 if(j.state!=="prepared"||!j.operator_approved||!Number.isFinite(expiry)||expiry<=Date.now()||expiry>Date.now()+1800000)throw Error("SPECIAL_WORKER_RELEASE_REQUIRED");
 const scope={owner:j.user_id,projectId:j.project_id,requestId:j.id,sha256:j.source_sha256,chunkIndex:options.chunkIndex};
 const p=prepareSpecialEditAttempt(j.operation,sourceUrl,scope,options.mask,options.replacement);
 if(p.requestHash!==j.request_hash)throw Error("SPECIAL_WORKER_HASH_MISMATCH");
 const owner=await db.auth.admin.getUserById(j.user_id);
 if(owner.error||!owner.data.user?.email_confirmed_at||!owner.data.user.email?.endsWith("@example.com")||!owner.data.user.app_metadata?.crelavo_fixture)throw Error("SPECIAL_WORKER_FIXTURE_OWNER_REQUIRED");
 const a=await db.from("studio_assets").select("id").eq("id",j.asset_id).eq("user_id",j.user_id).eq("project_id",j.project_id).eq("bucket_id","studio-private").eq("kind","video").maybeSingle();
 if(a.error||!a.data)throw Error("SPECIAL_WORKER_ASSET_SCOPE");
 const bucket=j.operation==="subtitles"?"studio-video-edit-audio":"studio-video-edit-transfer",u=new URL(sourceUrl),path=u.pathname.slice(("/storage/v1/object/sign/"+bucket+"/").length);
 const b=await db.storage.getBucket(bucket);
 if(b.error||b.data?.public!==false)throw Error("SPECIAL_WORKER_PRIVATE_STORAGE_REQUIRED");
 const source=await db.storage.from(bucket).download(path);
 const max=j.operation==="subtitles"?25000000:50000000;
 if(source.error||!source.data||source.data.size<32||source.data.size>max)throw Error("SPECIAL_WORKER_SOURCE_REQUIRED");
 const bytes=Buffer.from(await source.data.arrayBuffer());
 if(createHash("sha256").update(bytes).digest("hex")!==j.source_sha256)throw Error("SPECIAL_WORKER_SOURCE_CHANGED");
 const result=await submitSpecialEditOnce(j.operation,sourceUrl,scope,key,j.request_hash,async hash=>{
  const r=await db.rpc("studio_special_edit_claim",{p_id:j.id,p_hash:hash});
  return !r.error&&r.data===true;
 },options.mask,options.replacement,send,env);
 await observe(db,j,result.state,result.taskId);return result;
}
export async function pollPreparedSpecialEdit(db:SupabaseClient,id:string,key:string,durationSeconds:number,env=process.env,send:typeof fetch=fetch){
 guard(env);const j=await job(db,id);
 if(!j.provider_task_id||!["submitted","processing"].includes(j.state))throw Error("SPECIAL_WORKER_ORIGINAL_TASK_REQUIRED");
 const out=await pollSpecialEditOriginal(j.operation,j.provider_task_id,key,durationSeconds,send,env);
 await observe(db,j,out.state,j.provider_task_id);return out;
}
