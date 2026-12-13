import {randomUUID} from "node:crypto";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
import {batchAction,capFor,storedPlan} from "@/lib/studio-agent/server-scene-contract";
import {batchTable,serverSceneEnabled,serverSceneScope} from "@/lib/studio-agent/server-scene-worker";
export const runtime="nodejs";export const dynamic="force-dynamic";
const reply=(d:unknown,status=200)=>noStoreJson(d,{status});
async function context(req:Request){
 if(!serverSceneScope())return null;const token=bearerTokenFromRequest(req);if(!token)return null;
 const db=supabaseAdmin(),a=await db.auth.getUser(token);if(a.error||!a.data.user?.email_confirmed_at)return null;
 return {db,owner:a.data.user.id};
}
async function body(req:Request){
 const reader=req.body?.getReader();if(!reader)throw Error("body");let size=0;const chunks:Uint8Array[]=[];
 try{for(;;){const x=await reader.read();if(x.done)break;size+=x.value.byteLength;if(size>200000){await reader.cancel();throw Error("size")}chunks.push(x.value)}}
 finally{reader.releaseLock()}
 return JSON.parse(Buffer.concat(chunks,size).toString("utf8"));
}
function view(row:{id:string;scenes:unknown;state:string;next_index:number;cap_credits:number;reason:string|null}){
 const plan=storedPlan.parse(row.scenes);
 return {id:row.id,state:row.state,completed:row.next_index,total:plan.length,capCredits:row.cap_credits,reason:row.reason,scenes:plan.map((s,i)=>({index:s.index,model:s.model,jobId:s.jobId,state:i<row.next_index?"settled":i===row.next_index?row.state:"pending"}))};
}
export async function GET(req:Request){try{
 const c=await context(req);if(!c)return reply({ok:false,code:"verified_account_required"},403);
 const l=rateLimit({key:"server-scene-read:"+c.owner,limit:30,windowMs:60000});if(!l.allowed)return rateLimitResponse(l.resetAt);
 const r=await c.db.from(batchTable).select("*").eq("user_id",c.owner).order("created_at",{ascending:false}).limit(1);if(r.error)throw Error("read");
 return reply({ok:true,enabled:serverSceneEnabled(),batch:r.data?.[0]?view(r.data[0]):null,spend:false});
}catch{return reply({ok:false,code:"batch_unavailable"},503)}}
export async function POST(req:Request){try{
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({ok:false,code:"invalid_origin"},403);
 const c=await context(req);if(!c)return reply({ok:false,code:"verified_account_required"},403);
 const l=rateLimit({key:"server-scene-write:"+c.owner,limit:6,windowMs:60000});if(!l.allowed)return rateLimitResponse(l.resetAt);
 let p;try{p=batchAction.parse(await body(req))}catch{return reply({ok:false,code:"invalid_batch"},400)}
 if(p.action==="stop"){
  const r=await c.db.from(batchTable).update({state:"stopped",reason:"user_stopped",updated_at:new Date().toISOString()}).eq("id",p.id).eq("user_id",c.owner).in("state",["queued","waiting","review"]).select("*").maybeSingle();
  if(r.error||!r.data)return reply({ok:false,code:"stop_unconfirmed_check_history"},409);
  return reply({ok:true,batch:view(r.data),spend:false});
 }
 if(!serverSceneEnabled())return reply({ok:false,code:"batch_disabled"},403);
 if(capFor(p.scenes)!==p.capCredits)return reply({ok:false,code:"cap_mismatch"},409);
 const prior=await c.db.from(batchTable).select("*").eq("id",p.id).eq("user_id",c.owner).maybeSingle();if(prior.error)throw Error("prior");
 if(prior.data){const stored=storedPlan.parse(prior.data.scenes).map(({jobId,...scene})=>scene);if(JSON.stringify(stored)!==JSON.stringify(p.scenes)||prior.data.cap_credits!==p.capCredits)return reply({ok:false,code:"request_conflict"},409);return reply({ok:true,batch:view(prior.data),spend:false})}
 const w=await c.db.from("credit_balances").select("balance,reserved").eq("user_id",c.owner).maybeSingle();
 if(w.error||!w.data||!Number.isSafeInteger(w.data.balance)||!Number.isSafeInteger(w.data.reserved)||w.data.reserved<0||w.data.balance-w.data.reserved<p.capCredits)return reply({ok:false,code:"batch_credit_unavailable"},409);
 const scenes=p.scenes.map(s=>({...s,jobId:randomUUID()}));
 const r=await c.db.from(batchTable).insert({id:p.id,user_id:c.owner,scenes,cap_credits:p.capCredits}).select("*").single();
 if(r.error||!r.data)return reply({ok:false,code:"batch_conflict_check_history"},409);
 return reply({ok:true,batch:view(r.data),spend:false,creditsReserved:false});
}catch{return reply({ok:false,code:"batch_unconfirmed_check_history"},503)}}
