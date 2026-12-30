import {randomUUID,createHash} from "node:crypto";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
import {batchAction,capFor,storedPlan} from "@/lib/studio-agent/server-scene-contract";
import {batchTable,serverSceneEnabled,serverSceneScope} from "@/lib/studio-agent/server-scene-worker";
export const runtime="nodejs";export const dynamic="force-dynamic";
const reply=(d:unknown,status=200)=>noStoreJson(d,{status});
const assemblyEnabled=()=>serverSceneEnabled()&&process.env.CRELAVO_SERVER_SCENE_ASSEMBLY_ENABLED==="1";
const assemblyBucket="studio-video-live-private",assemblyMax=52428800,assemblyOrigin="https://yahegfagwxvixjnybkaw.supabase.co";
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
function view(row:{id:string;scenes:unknown;state:string;next_index:number;cap_credits:number;reason:string|null;assembly_state?:string;assembly_seconds?:number|null;assembly_width?:number|null;assembly_height?:number|null}){
 const plan=storedPlan.parse(row.scenes);
 return {id:row.id,state:row.state,completed:row.next_index,total:plan.length,capCredits:row.cap_credits,reason:row.reason,assemblyState:row.state==="stopped"?"not_requested":row.assembly_state??"not_requested",assemblyReady:row.state==="completed"&&row.assembly_state==="ready",assemblySeconds:row.assembly_seconds??null,assemblyWidth:row.assembly_width??null,assemblyHeight:row.assembly_height??null,scenes:plan.map((s,i)=>({index:s.index,model:s.model,jobId:s.jobId,state:i<row.next_index?"settled":i===row.next_index?row.state:"pending"}))};
}
type AssemblyMeta={state:string;assembly_state?:string|null;assembly_path?:string|null;assembly_sha?:string|null;assembly_bytes?:number|null;assembly_seconds?:number|null;assembly_width?:number|null;assembly_height?:number|null};
function assemblyVerified(j:AssemblyMeta,owner:string,id:string){
 return !(j.state!=="completed"||j.assembly_state!=="ready"||!(/^[a-f0-9]{64}$/.test(j.assembly_sha??""))||j.assembly_path!==owner+"/"+id+"/"+j.assembly_sha+".mp4"||!Number.isSafeInteger(j.assembly_bytes)||(j.assembly_bytes??0)<1024||(j.assembly_bytes??0)>assemblyMax||!Number.isInteger(j.assembly_seconds)||(j.assembly_seconds??0)<4||(j.assembly_seconds??0)>150||!["1280x720","720x1280","720x720"].includes(j.assembly_width+"x"+j.assembly_height));
}
export async function GET(req:Request){try{
 const c=await context(req);if(!c)return reply({ok:false,code:"verified_account_required"},403);
 const l=rateLimit({key:"server-scene-read:"+c.owner,limit:30,windowMs:60000});if(!l.allowed)return rateLimitResponse(l.resetAt);
 const params=new URL(req.url).searchParams,downloadId=params.get("download"),history=params.get("history"),mode=params.get("mode")??"download";
 if(params.getAll("download").length>1||params.getAll("mode").length>1||!["download","preview"].includes(mode)||(params.has("mode")&&downloadId===null))return reply({ok:false,code:"invalid_mode"},400);
 if(history!==null){
  const raw=params.get("page")??"0";
  if(downloadId!==null||history!=="1"||params.getAll("history").length!==1||params.getAll("page").length>1||!/^\d{1,4}$/.test(raw)||Number(raw)>2000)return reply({ok:false,code:"invalid_page"},400);
  const page=Number(raw),size=8,start=page*size;
  const r=await c.db.from(batchTable).select("id,state,scenes,next_index,cap_credits,created_at,assembly_state,assembly_path,assembly_sha,assembly_bytes,assembly_seconds,assembly_width,assembly_height").eq("user_id",c.owner).order("created_at",{ascending:false}).order("id",{ascending:false}).range(start,start+size);
  if(r.error)throw Error("history");
  const rows=r.data??[];
  const batches=rows.slice(0,size).map(row=>({id:row.id,state:row.state,completed:row.next_index,total:storedPlan.parse(row.scenes).length,capCredits:row.cap_credits,createdAt:row.created_at,assemblyState:row.state==="stopped"?"not_requested":row.assembly_state??"not_requested",assemblyReady:assemblyVerified(row,c.owner,row.id)}));
  return reply({ok:true,page,hasMore:page<2000&&rows.length>size,batches,spend:false});
 }
 if(downloadId!==null){
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(downloadId))return reply({ok:false,code:"invalid_batch"},400);
  const r=await c.db.from(batchTable).select("state,assembly_state,assembly_path,assembly_sha,assembly_bytes,assembly_seconds,assembly_width,assembly_height").eq("id",downloadId).eq("user_id",c.owner).maybeSingle(),j=r.data;
  if(r.error||!j||!assemblyVerified(j,c.owner,downloadId))return reply({ok:false,code:"assembly_not_verified"},409);
  const b=await c.db.storage.getBucket(assemblyBucket);if(b.error||b.data?.public!==false||Number(b.data.file_size_limit)!==assemblyMax||b.data.allowed_mime_types?.join(",")!=="video/mp4")throw Error("bucket");
  const store=c.db.storage.from(assemblyBucket),obj=await store.download(j.assembly_path);if(obj.error||!obj.data||obj.data.size!==j.assembly_bytes||obj.data.type.split(";")[0]!=="video/mp4"||createHash("sha256").update(Buffer.from(await obj.data.arrayBuffer())).digest("hex")!==j.assembly_sha)throw Error("readback");
  const filename="crelavo-film-"+downloadId+".mp4";
  const signed=await store.createSignedUrl(j.assembly_path,60,mode==="preview"?undefined:{download:filename});if(signed.error||!signed.data?.signedUrl)throw Error("sign");
  const u=new URL(signed.data.signedUrl),tokens=u.searchParams.getAll("token"),downloads=u.searchParams.getAll("download");
  if(u.origin!==assemblyOrigin||u.username||u.password||u.hash||u.pathname!=="/storage/v1/object/sign/"+assemblyBucket+"/"+j.assembly_path||tokens.length!==1||!tokens[0].trim()||[...u.searchParams.keys()].some(k=>!["token","download"].includes(k))||(mode==="preview"?downloads.length!==0:downloads.length!==1||downloads[0]!==filename))throw Error("scope");
  return reply({ok:true,id:downloadId,url:u.href,sha256:j.assembly_sha,byteLength:j.assembly_bytes,mode,kind:"assembly",spend:false});
 }
 const r=await c.db.from(batchTable).select("*").eq("user_id",c.owner).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(1);if(r.error)throw Error("read");
 return reply({ok:true,enabled:serverSceneEnabled(),assemblyEnabled:assemblyEnabled(),batch:r.data?.[0]?view(r.data[0]):null,spend:false});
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
 if(p.assemble===true&&!assemblyEnabled())return reply({ok:false,code:"assembly_disabled"},403);
 const prior=await c.db.from(batchTable).select("*").eq("id",p.id).eq("user_id",c.owner).maybeSingle();if(prior.error)throw Error("prior");
 if(prior.data){const stored=storedPlan.parse(prior.data.scenes).map(({jobId,...scene})=>scene);if(JSON.stringify(stored)!==JSON.stringify(p.scenes)||prior.data.cap_credits!==p.capCredits||(prior.data.assembly_state!=="not_requested")!==(p.assemble===true))return reply({ok:false,code:"request_conflict"},409);return reply({ok:true,batch:view(prior.data),spend:false})}
 const w=await c.db.from("credit_balances").select("balance,reserved").eq("user_id",c.owner).maybeSingle();
 if(w.error||!w.data||!Number.isSafeInteger(w.data.balance)||!Number.isSafeInteger(w.data.reserved)||w.data.reserved<0||w.data.balance-w.data.reserved<p.capCredits)return reply({ok:false,code:"batch_credit_unavailable"},409);
 const scenes=p.scenes.map(s=>({...s,jobId:randomUUID()}));
 const r=await c.db.from(batchTable).insert({id:p.id,user_id:c.owner,scenes,cap_credits:p.capCredits,assembly_state:p.assemble===true?"queued":"not_requested"}).select("*").single();
 if(r.error||!r.data)return reply({ok:false,code:"batch_conflict_check_history"},409);
 return reply({ok:true,batch:view(r.data),spend:false,creditsReserved:false});
}catch{return reply({ok:false,code:"batch_unconfirmed_check_history"},503)}}
