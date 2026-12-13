import "server-only";
import {createHash,randomBytes} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import ffmpeg from "ffmpeg-static";
import {supabaseAdmin} from "@/lib/supabase";
const origin="https://yahegfagwxvixjnybkaw.supabase.co",bucket="studio-video-live-private",table="studio_runway_customer_jobs",model="gen4.5",max=50000000;
export const runwayCredits=1200,runwayCap=600000;
type DB=ReturnType<typeof supabaseAdmin>;
export function runwayScope(env=process.env){return env.VERCEL_ENV==="production"&&env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")===origin&&env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"}
export function runwayAdmission(env=process.env){return runwayScope(env)&&env.CRELAVO_RUNWAY_CUSTOMER_ENABLED==="1"&&!!env.RUNWAY_API_KEY?.trim()&&!!ffmpeg&&(env.CRON_SECRET?.trim().length??0)>=24}
export function runwayHash(owner:string,prompt:string){return createHash("sha256").update(JSON.stringify({version:"runway-gen45-720p-v1",owner,prompt,credits:runwayCredits,cap:runwayCap,model,seconds:5,ratio:"16:9",resolution:"720p"})).digest("hex")}
export type RunwayReference={id:string;sha256:string};
export function runwayReferenceEnabled(env=process.env){return runwayScope(env)&&env.CRELAVO_RUNWAY_REFERENCE_ENABLED==="1"}
export function runwayReferenceHash(owner:string,prompt:string,ref:RunwayReference){return createHash("sha256").update(JSON.stringify({version:"runway-gen45-first-frame-v1",owner,prompt,credits:runwayCredits,cap:runwayCap,model,seconds:5,ratio:"16:9",resolution:"720p",referenceId:ref.id,referenceSha256:ref.sha256})).digest("hex")}
export async function loadRunwayReference(db:DB,owner:string,id:string){
 if(!runwayReferenceEnabled()||!uuid.test(id))throw Error("runway_reference_disabled");
 const {loadOwnedAssistantImage}=await import("./assistant-image-reference");
 const image=await loadOwnedAssistantImage(db,owner,id);
 const sha256=createHash("sha256").update(image).digest("hex");
 return {id,sha256,image};
}
export function runwaySubmission(prompt:string,image?:string){
 if(image!==undefined&&!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image))throw Error("runway_reference_invalid");
 return {url:"https://api.dev.runwayml.com/v1/"+(image?"image_to_video":"text_to_video"),body:{model:"gen4.5",ratio:"1280:720",duration:5,promptText:prompt,...(image?{promptImage:image}:{})}};
}
export async function runwayPolicy(db:DB){const r=await db.from("studio_runway_customer_policy").select("enabled,credits,cap_micro_usd,daily_micro_usd").eq("singleton",true).maybeSingle();return !r.error&&r.data?.enabled===true&&r.data.credits===runwayCredits&&r.data.cap_micro_usd===runwayCap&&r.data.daily_micro_usd===1200000}
export async function runwayTransition(db:DB,owner:string,id:string,hash:string,action:string,extra:Record<string,unknown>={}){const r=await db.rpc("studio_runway_customer_transition",{p_user:owner,p_id:id,p_action:action,p_hash:hash,...extra});if(r.error)throw Error(r.error.message);return r.data}
async function read(url:string,options:RequestInit={},limit=250000){
 const r=await fetch(url,{...options,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error("runway_http_"+r.status);const reader=r.body?.getReader();if(!reader)throw Error("runway_body_missing");const parts:Buffer[]=[];let size=0;try{for(;;){const v=await reader.read();if(v.done)break;size+=v.value.length;if(size>limit)throw Error("runway_body_limit");parts.push(Buffer.from(v.value));}}finally{await reader.cancel().catch(()=>{})}return Buffer.concat(parts,size);
}
const json=async(url:string,options:RequestInit)=>JSON.parse((await read(url,options)).toString("utf8"));
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function verifyRunwayMedia(bytes:Buffer){
 if(!ffmpeg||bytes.length<1024||bytes.length>max||bytes.subarray(4,8).toString()!=="ftyp")throw Error("runway_mp4_unverified");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-runway-"));
 try{
  const file=join(dir,"artifact.mp4");await writeFile(file,bytes,{mode:0o600});
  const out=await promisify(execFile)(ffmpeg,["-hide_banner","-nostdin","-xerror","-err_detect","explode","-threads","1","-max_pixels","8294400","-protocol_whitelist","file,pipe","-f","mov","-i",file,"-map","0:V:0","-an","-vf","showinfo","-progress","pipe:1","-nostats","-f","null","-"],{timeout:30000,maxBuffer:8*1024*1024});
  const frames=out.stderr.split("\n").filter(l=>l.includes("Parsed_showinfo")&&/\bn:\s*\d+\b/.test(l));
  const duration=Number(Array.from(out.stdout.matchAll(/^out_time_us=(\d+)$/gm)).at(-1)?.[1])/1000000;
  if(!frames.length||frames.some(l=>!/\bs:1280x720\b/.test(l))||!/^progress=end$/m.test(out.stdout)||!Number.isFinite(duration)||Math.abs(duration-5)>.5)throw Error("runway_geometry_review");
 }finally{await rm(dir,{recursive:true,force:true})}
 return createHash("sha256").update(bytes).digest("hex");
}
export const runwayUsageTag=(id:string)=>"crelavo-job:"+id.toLowerCase();
export function parseRunwayUsage(body:unknown,id:string,startDate:string,beforeDate:string){
 const b=body as {results?:{date:string;usedCredits:{model:string;amount:number}[]}[];resultsByTag?:{date:string;usedCredits:{tag:string;amount:number}[]}[]};
 if(!Array.isArray(b?.results)||!Array.isArray(b.resultsByTag)||b.results.length>8||b.resultsByTag.length>8)throw Error("runway_usage_shape");
 const totals=(rows:unknown[],field:"model"|"tag",expected:string)=>{let sum=0;const dates=new Set<string>();for(const raw of rows){const v=raw as {date:string;usedCredits:Record<string,unknown>[]};if(!/^\d{4}-\d{2}-\d{2}$/.test(v.date)||v.date<startDate||v.date>=beforeDate||dates.has(v.date)||!Array.isArray(v.usedCredits)||v.usedCredits.length>1)throw Error("runway_usage_scope");dates.add(v.date);for(const c of v.usedCredits){if(c[field]!==expected||!Number.isSafeInteger(c.amount)||Number(c.amount)<0)throw Error("runway_usage_identity");sum+=Number(c.amount);}}return sum;};
 const units=totals(b.results,"model","gen4.5"),tagUnits=totals(b.resultsByTag,"tag",runwayUsageTag(id));if(units!==tagUnits||units>60)throw Error("runway_usage_cost_review");
 if(units!==60)return null;return {cost:units*10000,hash:createHash("sha256").update(JSON.stringify({tag:runwayUsageTag(id),startDate,beforeDate,model:"gen4.5",units,results:b.results,resultsByTag:b.resultsByTag})).digest("hex")};
}
export async function readRunwayReceipt(id:string,claimedAt:string,key:string){
 const start=Date.parse(claimedAt);if(!uuid.test(id)||!Number.isFinite(start)||start>Date.now()||Date.now()-start>604800000)throw Error("runway_billing_window");
 const startDate=new Date(start).toISOString().slice(0,10),beforeDate=new Date(Date.now()+86400000).toISOString().slice(0,10),tag=runwayUsageTag(id);
 const b=await json("https://api.dev.runwayml.com/v1/organization/usage",{method:"POST",headers:{Authorization:"Bearer "+key,"X-Runway-Version":"2024-11-06","Content-Type":"application/json"},body:JSON.stringify({startDate,beforeDate,tags:[tag],groupBy:"tag:crelavo-job"})});return parseRunwayUsage(b,id,startDate,beforeDate);
}
async function privateBucket(db:DB){const b=await db.storage.getBucket(bucket);if(b.error||b.data?.public!==false||Number(b.data.file_size_limit)!==52428800||b.data.allowed_mime_types?.join(",")!=="video/mp4")throw Error("runway_storage_unverified");return db.storage.from(bucket)}
// One fixed synthetic acceptance request; no normal customer can enter this lane.
// Approval is created separately by the operator, expires within 30 minutes and
// cannot recreate a task after the durable claim or settlement.
const runwayPilotId="c0f2d1a3-0ab3-4e3d-94b6-b5c560bb41f1",runwayPilotKey="runway_customer_pilot_20261210";
const runwayPilotEmail="runway-customer-acceptance-20261210@example.com",runwayPilotTag="runway-customer-acceptance-v1";
const runwayPilotPrompt="A cobalt blue ceramic mug slowly rotates on an ivory tabletop, soft daylight.";
export function validRunwayPilotApproval(value:unknown,state:"approved"|"prepared",now=Date.now()){
 if(!value||typeof value!=="object"||Array.isArray(value))return false;
 const v=value as Record<string,unknown>,expiry=typeof v.expiresAt==="string"?Date.parse(v.expiresAt):NaN;
 return v.state===state&&v.maxMicroUSD===600000&&v.id===runwayPilotId&&Number.isFinite(expiry)&&expiry>now&&expiry<=now+1800000&&(state==="approved"?v.owner==null:typeof v.owner==="string"&&uuid.test(v.owner));
}
async function runwayPilotTransition(db:DB,owner:string,action:"reserve"|"claim",hash:string){
 const r=await db.rpc("studio_runway_customer_pilot_transition",{p_user:owner,p_id:runwayPilotId,p_action:action,p_hash:hash,p_prompt:action==="reserve"?runwayPilotPrompt:null});
 if(r.error)throw Error("runway_pilot_transition_review");
 return r.data;
}
async function prepareRunwayPilot(db:DB){
 if(!runwayAdmission()||await runwayPolicy(db))return;
 const a=await db.from("platform_configs").select("value").eq("key",runwayPilotKey).maybeSingle();
 if(a.error||!validRunwayPilotApproval(a.data?.value,"approved"))return;
 const approval=a.data!.value;
 // Claim preparation before any fixture creation. A crash is review-only.
 const prior=await db.from(table).select("id").or("id.eq."+runwayPilotId+",state.in.(reserved,claimed,submitted,reconcile_required)").limit(1);
 if(prior.error||prior.data?.length)return;
 const claim=await db.from("platform_configs").update({value:{...approval,state:"preparing"},updated_at:new Date().toISOString()}).eq("key",runwayPilotKey).eq("value->>state","approved").eq("value->>expiresAt",approval.expiresAt).select("key").maybeSingle();
 if(claim.error||!claim.data)return;
 const created=await db.auth.admin.createUser({email:runwayPilotEmail,password:randomBytes(32).toString("base64url")+"Aa1!",email_confirm:true,app_metadata:{crelavo_fixture:runwayPilotTag}});
 const u=created.data.user;if(created.error||!u||u.email!==runwayPilotEmail||!u.email_confirmed_at||u.app_metadata?.crelavo_fixture!==runwayPilotTag)throw Error("runway_pilot_fixture_create_review");
 const owner=u.id;
 const profile=await db.from("profiles").select("id,email,role").eq("id",owner).maybeSingle();
 if(profile.error||profile.data&&(profile.data.email!==runwayPilotEmail||profile.data.role!=="user"))throw Error("runway_pilot_profile_review");
 if(!profile.data){const r=await db.from("profiles").insert({id:owner,email:runwayPilotEmail,role:"user",full_name:"Synthetic Runway acceptance"});if(r.error)throw Error("runway_pilot_profile_create_review");}
 const w=await db.from("credit_balances").select("balance,reserved,current_subscription_credits,rolled_over_credits,topup_credits,bonus_credits").eq("user_id",owner).maybeSingle();
 if(w.error||w.data&&(w.data.reserved!==0||w.data.current_subscription_credits!==0||w.data.rolled_over_credits!==0||w.data.topup_credits!==0||w.data.balance!==w.data.bonus_credits))throw Error("runway_pilot_wallet_review");
 const seed=await db.from("credit_balances").upsert({user_id:owner,balance:1200,reserved:0,current_subscription_credits:0,rolled_over_credits:0,topup_credits:0,bonus_credits:1200,billing_cycle_ends_at:null,topup_expires_at:null},{onConflict:"user_id"});
 if(seed.error)throw Error("runway_pilot_seed_review");
 const prepared={...approval,owner,state:"prepared"};
 if(!validRunwayPilotApproval(prepared,"prepared"))throw Error("runway_pilot_expired");
 const r=await db.from("platform_configs").update({value:prepared,updated_at:new Date().toISOString()}).eq("key",runwayPilotKey).eq("value->>state","preparing").eq("value->>expiresAt",approval.expiresAt).select("key").maybeSingle();
 if(r.error||!r.data)throw Error("runway_pilot_prepare_review");
 const queued=await runwayPilotTransition(db,owner,"reserve",runwayHash(owner,runwayPilotPrompt));
 if(queued.state!=="reserved")throw Error("runway_pilot_reserve_review");
}
export async function runwayCustomerTick(){
 if(!runwayScope())return "disabled";
 const db=supabaseAdmin();await prepareRunwayPilot(db);const q=await db.from(table).select("*").in("state",["reserved","claimed","submitted","reconcile_required"]).order("created_at").limit(1);
 if(q.error)throw Error("runway_queue_unavailable");const j=q.data?.[0];if(!j)return "idle";
 const owner=j.user_id,id=j.id,hash=j.plan_hash;
 const reference=j.reference_id==null&&j.reference_sha256==null?null:{id:j.reference_id,sha256:j.reference_sha256};
 if(reference&&(!uuid.test(reference.id)||!/^\w{64}$/.test(reference.sha256)||!/^[a-f0-9]{64}$/.test(reference.sha256)))throw Error("runway_reference_invalid");
 if(!uuid.test(owner)||!uuid.test(id)||j.credits!==runwayCredits||j.cap_micro_usd!==runwayCap||hash!==(reference?runwayReferenceHash(owner,j.prompt,reference):runwayHash(owner,j.prompt)))throw Error("runway_job_scope");
 const pilot=id===runwayPilotId;
 const call=(action:string,extra:Record<string,unknown>={})=>pilot&&action==="claim"?runwayPilotTransition(db,owner,"claim",hash):runwayTransition(db,owner,id,hash,action,extra);
 if(j.state==="claimed"||j.state==="reconcile_required")return "review_required";
 const key=process.env.RUNWAY_API_KEY?.trim();
 const headers={Authorization:"Bearer "+key,"X-Runway-Version":"2024-11-06","Content-Type":"application/json"};
 if(j.state==="reserved"){
  if(Date.parse(j.expires_at)<=Date.now()){await call("cancel");return "expired_refunded"}
  if(!runwayAdmission()||!key)return "admission_disabled";
  if(pilot){const a=await db.from("platform_configs").select("value").eq("key",runwayPilotKey).maybeSingle();if(a.error||!validRunwayPilotApproval(a.data?.value,"prepared")||a.data?.value.owner!==owner||j.prompt!==runwayPilotPrompt)return "pilot_approval_required";}else if(!await runwayPolicy(db))return "admission_disabled";
  const org=await json("https://api.dev.runwayml.com/v1/organization",{headers});
  if(!Number.isSafeInteger(org.creditBalance)||org.creditBalance<60||!org.tier?.models?.["gen4.5"])return "provider_capacity_review";
  let image:string|undefined;
  if(reference){if(!runwayReferenceEnabled()||pilot)return "reference_admission_disabled";try{const loaded=await loadRunwayReference(db,owner,reference.id);if(loaded.sha256!==reference.sha256)throw Error("reference_changed");image=loaded.image;}catch{await call("cancel");return "reference_unavailable_refunded";}}
  const submission=runwaySubmission(j.prompt,image);
  await privateBucket(db);const claim=await call("claim");if(claim.state!=="claimed")return "not_claimed";
  const task=await json(submission.url,{method:"POST",headers:{...headers,"X-Runway-Tags":runwayUsageTag(id)},body:JSON.stringify(submission.body)});
  if(typeof task.id!=="string"||!uuid.test(task.id))throw Error("runway_submit_unconfirmed");
  await call("submit",{p_task:task.id});return "submitted";
 }
 if(j.state!=="submitted"||!key||!uuid.test(j.request_id))return "review_required";
 const task=j.request_id,result=j.artifact_sha?{id:task,status:"SUCCEEDED"}:await json("https://api.dev.runwayml.com/v1/tasks/"+task,{headers});
 if(result.id!==task)throw Error("runway_task_mismatch");
 if(["PENDING","RUNNING","THROTTLED"].includes(result.status))return "processing";
 if(result.status!=="SUCCEEDED")return "terminal_cost_review";
 
 let sha:string,bytes:Buffer,path:string,store=await privateBucket(db);
 if(j.artifact_sha!==null||j.artifact_path!==null||j.artifact_bytes!==null){
  sha=j.artifact_sha;path=j.artifact_path;
  if(!/^[a-f0-9]{64}$/.test(sha)||path!==owner+"/"+id+"/"+sha+".mp4"||!Number.isSafeInteger(j.artifact_bytes)||j.artifact_bytes<1024||j.artifact_bytes>max)throw Error("runway_stored_proof");
  const obj=await store.download(path);if(obj.error||!obj.data||obj.data.size!==j.artifact_bytes||obj.data.type.split(";")[0]!=="video/mp4")throw Error("runway_stored_artifact");
  bytes=Buffer.from(await obj.data.arrayBuffer());if(createHash("sha256").update(bytes).digest("hex")!==sha)throw Error("runway_readback");
 }else{
  if(!Array.isArray(result.output)||result.output.length!==1||typeof result.output[0]!=="string")throw Error("runway_output_scope");
  const u=new URL(result.output[0]),hosts=new Set(["dnznrvs05pmza.cloudfront.net","dnf8butk8bbsy.cloudfront.net","d1y6zccyuj4x6c.cloudfront.net","d1zxmob2olb5kh.cloudfront.net","d2jqrm6oza8nb6.cloudfront.net"]);
  if(u.protocol!=="https:"||u.username||u.password||u.port||!hosts.has(u.hostname))throw Error("runway_output_host");
  bytes=await read(u.href,{},max);sha=await verifyRunwayMedia(bytes);path=owner+"/"+id+"/"+sha+".mp4";
  await store.upload(path,bytes,{contentType:"video/mp4",upsert:false,cacheControl:"0"});
  const obj=await store.download(path);if(obj.error||!obj.data||obj.data.size!==bytes.length||obj.data.type.split(";")[0]!=="video/mp4"||createHash("sha256").update(Buffer.from(await obj.data.arrayBuffer())).digest("hex")!==sha)throw Error("runway_readback");
  const saved=await db.from(table).update({artifact_sha:sha,artifact_bytes:bytes.length,artifact_path:path,updated_at:new Date().toISOString()}).eq("id",id).eq("user_id",owner).eq("state","submitted").eq("request_id",task).is("artifact_sha",null).select("id").maybeSingle();
  if(saved.error||!saved.data)return "artifact_write_review";
 }
 const bill=await readRunwayReceipt(id,j.claimed_at,key);if(!bill)return "billing_pending";
 await call("settle",{p_task:task,p_receipt:bill.hash,p_cost:bill.cost,p_sha:sha,p_bytes:bytes.length});return "settled";
}
export async function signRunwayCustomerVideo(db:DB,owner:string,id:string,mode:"download"|"preview"){
 if(!runwayScope())return null;
 const r=await db.from(table).select("state,credits,cap_micro_usd,actual_micro_usd,receipt_hash,artifact_sha,artifact_bytes,artifact_path,request_id").eq("id",id).eq("user_id",owner).maybeSingle();
 if(r.error||!r.data)return null;const j=r.data;
 if(j.state!=="settled"||j.credits!==runwayCredits||j.cap_micro_usd!==runwayCap||!uuid.test(j.request_id)||!Number.isSafeInteger(j.actual_micro_usd)||j.actual_micro_usd<1||j.actual_micro_usd>runwayCap||!/^[a-f0-9]{64}$/.test(j.receipt_hash)||!/^[a-f0-9]{64}$/.test(j.artifact_sha)||!Number.isSafeInteger(j.artifact_bytes)||j.artifact_bytes<1024||j.artifact_bytes>max||j.artifact_path!==owner+"/"+id+"/"+j.artifact_sha+".mp4")throw Error("runway_delivery_unverified");
 const store=await privateBucket(db),obj=await store.download(j.artifact_path);
 if(obj.error||!obj.data||obj.data.size!==j.artifact_bytes||obj.data.type.split(";")[0]!=="video/mp4"||createHash("sha256").update(Buffer.from(await obj.data.arrayBuffer())).digest("hex")!==j.artifact_sha)throw Error("runway_readback");
 const s=await store.createSignedUrl(j.artifact_path,60,{download:mode==="download"});if(s.error||!s.data?.signedUrl)throw Error("runway_sign");const u=new URL(s.data.signedUrl);if(u.origin!==origin||u.pathname!=="/storage/v1/object/sign/"+bucket+"/"+j.artifact_path||!u.searchParams.get("token"))throw Error("runway_sign_scope");
 return {id,url:u.href,expiresIn:60 as const,mode,sha256:j.artifact_sha,byteLength:j.artifact_bytes};
}
