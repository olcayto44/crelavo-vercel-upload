// Isolated one-shot Wan acceptance, derived from the production transport.
import {createHash} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
const ffmpeg="/usr/bin/ffmpeg";
import {createClient} from "@supabase/supabase-js";
import {randomBytes} from "node:crypto";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",bucket="studio-video-live-private",table="studio_wan_customer_jobs",model="fal-ai/wan/v2.2-a14b/text-to-video/turbo",max=50000000;
export const wanCredits=200,wanCap=100000;
type DB=ReturnType<typeof createClient>;
const pilotId="bfa73a37-0672-4e72-8d48-01a05eaa1210",fixtureEmail="wan-acceptance-20261210@example.com",fixtureTag="wan22-one-shot-20261210",prompt="A blue ceramic vase on a neutral studio pedestal, gentle camera movement, soft lighting.";
const e=process.env;
function wanScope(env=process.env){return env.VERCEL_ENV!=="production"&&env.RAILWAY_ENVIRONMENT_NAME==="staging"&&env.RAILWAY_SERVICE_NAME==="model-media-worker"&&env.MODEL_MEDIA_TEST_DATABASE_URL===origin&&env.MODEL_MEDIA_TEST_DATABASE_ORIGIN===origin&&env.CRELAVO_WAN_ISOLATED_TEST==="one-wan-010-20261210"&&!!env.MODEL_MEDIA_TEST_SERVICE_KEY?.trim()}
function wanAdmission(env=process.env){return wanScope(env)&&!!env.FAL_KEY?.trim()&&!!env.FAL_BILLING_KEY?.trim()}
export function wanHash(owner:string,prompt:string){return createHash("sha256").update(JSON.stringify({version:"wan22-480p-v1",owner,prompt,credits:wanCredits,cap:wanCap,model,seconds:5,ratio:"16:9",resolution:"480p"})).digest("hex")}
export async function wanPolicy(db:DB){const r=await db.from("studio_wan_customer_policy").select("enabled,credits,cap_micro_usd,daily_micro_usd").eq("singleton",true).maybeSingle();return !r.error&&r.data?.enabled===true&&r.data.credits===wanCredits&&r.data.cap_micro_usd===wanCap&&r.data.daily_micro_usd===200000}
export async function wanTransition(db:DB,owner:string,id:string,hash:string,action:string,extra:Record<string,unknown>={}){const r=await db.rpc("studio_wan_customer_transition",{p_user:owner,p_id:id,p_action:action,p_hash:hash,...extra});if(r.error)throw Error(r.error.message);return r.data}
async function read(url:string,options:RequestInit={},limit=250000){
 const r=await fetch(url,{...options,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error("wan_http_"+r.status);const reader=r.body?.getReader();if(!reader)throw Error("wan_body_missing");const parts:Buffer[]=[];let size=0;try{for(;;){const v=await reader.read();if(v.done)break;size+=v.value.length;if(size>limit)throw Error("wan_body_limit");parts.push(Buffer.from(v.value));}}finally{await reader.cancel().catch(()=>{})}return Buffer.concat(parts,size);
}
const json=async(url:string,options:RequestInit)=>JSON.parse((await read(url,options)).toString("utf8"));
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function verifyMedia(bytes:Buffer){
 if(!ffmpeg||bytes.length<1024||bytes.length>max||bytes.subarray(4,8).toString()!=="ftyp")throw Error("wan_mp4_unverified");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-wan-"));
 try{
  const file=join(dir,"artifact.mp4");await writeFile(file,bytes,{mode:0o600});
  const out=await promisify(execFile)(ffmpeg,["-hide_banner","-nostdin","-xerror","-err_detect","explode","-threads","1","-max_pixels","8294400","-protocol_whitelist","file,pipe","-f","mov","-i",file,"-map","0:V:0","-an","-vf","showinfo","-progress","pipe:1","-nostats","-f","null","-"],{timeout:30000,maxBuffer:8*1024*1024});
  const frames=out.stderr.split("\n").filter(l=>l.includes("Parsed_showinfo")&&/\bn:\s*\d+\b/.test(l));
  const duration=Number(Array.from(out.stdout.matchAll(/^out_time_us=(\d+)$/gm)).at(-1)?.[1])/1000000;
  if(!frames.length||frames.some(l=>!/\bs:832x480\b/.test(l))||!/^progress=end$/m.test(out.stdout)||!Number.isFinite(duration)||Math.abs(duration-5)>.5)throw Error("wan_geometry_review");
 }finally{await rm(dir,{recursive:true,force:true})}
 return createHash("sha256").update(bytes).digest("hex");
}
async function receipt(task:string,claimedAt:string,key:string){
 const start=Date.parse(claimedAt);if(!uuid.test(task)||!Number.isFinite(start)||start>Date.now()||Date.now()-start>604800000)throw Error("wan_billing_window");
 const u=new URL("https://api.fal.ai/v1/models/billing-events");u.searchParams.set("request_id",task);u.searchParams.set("endpoint_id",model);u.searchParams.set("start",new Date(start-300000).toISOString());u.searchParams.set("end",new Date().toISOString());u.searchParams.set("limit","100");
 const b=await json(u.href,{headers:{Authorization:"Key "+key}});
 if(b.has_more!==false||b.next_cursor!==null||!Array.isArray(b.billing_events)||b.billing_events.length>1)throw Error("wan_receipt_review");
 if(!b.billing_events.length)return null;
 const v=b.billing_events[0],when=Date.parse(v.timestamp);
 if(v.request_id!==task||v.endpoint_id!==model||!Number.isFinite(when)||when<start-300000||when>Date.now()+60000||typeof v.cost_total!=="number"||!Number.isFinite(v.cost_total)||v.cost_total<0||!Number.isSafeInteger(v.cost_estimate_nano_usd)||Math.abs(v.cost_total*1e9-v.cost_estimate_nano_usd)>1)throw Error("wan_receipt_mismatch");
 const cost=Math.ceil(v.cost_estimate_nano_usd/1000);if(cost>wanCap)throw Error("wan_cost_review");
 return {cost,hash:createHash("sha256").update(JSON.stringify(v)).digest("hex")};
}
async function privateBucket(db:DB){const b=await db.storage.getBucket(bucket);if(b.error||b.data?.public!==false||Number(b.data.file_size_limit)!==52428800||b.data.allowed_mime_types?.join(",")!=="video/mp4")throw Error("wan_storage_unverified");return db.storage.from(bucket)}
async function wanCustomerTick(db:DB,fixtureOwner:string){
 if(!wanScope())return "disabled";
 const q=await db.from(table).select("*").eq("id",pilotId).eq("user_id",fixtureOwner).in("state",["reserved","claimed","submitted","reconcile_required"]).limit(1);
 if(q.error)throw Error("wan_queue_unavailable");const j=q.data?.[0];if(!j)return "idle";
 const owner=j.user_id,id=j.id,hash=j.plan_hash;
 if(id!==pilotId||owner!==fixtureOwner||!uuid.test(owner)||!uuid.test(id)||j.credits!==wanCredits||j.cap_micro_usd!==wanCap||hash!==wanHash(owner,j.prompt))throw Error("wan_job_scope");
 const call=(action:string,extra:Record<string,unknown>={})=>wanTransition(db,owner,id,hash,action,extra);
 if(j.state==="claimed"||j.state==="reconcile_required")return "review_required";
 const key=e.FAL_KEY?.trim(),billing=e.FAL_BILLING_KEY?.trim();
 if(j.state==="reserved"){
  if(Date.parse(j.expires_at)<=Date.now()){await call("cancel");return "expired_refunded"}
  if(!wanAdmission()||!await wanPolicy(db)||!key||!billing)return "admission_disabled";
  const auth={Authorization:"Key "+key};const prices=await json("https://api.fal.ai/v1/models/pricing?endpoint_id="+encodeURIComponent(model),{headers:auth}),price=prices.prices?.[0];
  if(prices.prices?.length!==1||prices.has_more||price.endpoint_id!==model||price.currency!=="USD"||price.unit!=="videos"||!(typeof price.unit_price==="number"||typeof price.unit_price==="string"&&/^\d+(\.\d{1,9})?$/.test(price.unit_price))||Number(price.unit_price)<=0||Number(price.unit_price)>.1)return "price_review";
  await privateBucket(db);const claim=await call("claim");if(claim.state!=="claimed")return "not_claimed";
  const task=await json("https://queue.fal.run/"+model,{method:"POST",headers:{...auth,"Content-Type":"application/json"},body:JSON.stringify({prompt:j.prompt,resolution:"480p",aspect_ratio:"16:9",enable_safety_checker:true,enable_prompt_expansion:false})});
  if(typeof task.request_id!=="string"||!uuid.test(task.request_id))throw Error("wan_submit_unconfirmed");
  await call("submit",{p_task:task.request_id});return "submitted";
 }
 if(j.state!=="submitted"||!key||!billing||!uuid.test(j.request_id))return "review_required";
 const auth={Authorization:"Key "+key},task=j.request_id,base="https://queue.fal.run/fal-ai/wan/requests/"+task;
 const state=await json(base+"/status",{headers:auth});if(["IN_QUEUE","IN_PROGRESS"].includes(state.status))return "processing";
 if(!["COMPLETED","FAILED"].includes(state.status))return "review_required";
 const bill=await receipt(task,j.claimed_at,billing);if(!bill)return "billing_pending";
 if(state.status==="FAILED"){if(bill.cost!==0)return "charged_failure_review";await call("fail",{p_task:task,p_receipt:bill.hash,p_cost:0});return "refunded"}
 if(bill.cost<=0)return "billing_review";
 const out=await json(base,{headers:auth}),u=new URL(out.video?.url??"");
 if(u.protocol!=="https:"||u.username||u.password||u.port||!(u.hostname.endsWith(".fal.media")||u.hostname==="fal.media"))throw Error("wan_output_host");
 const bytes=await read(u.href,{},max),sha=await verifyMedia(bytes),path=owner+"/"+id+"/"+sha+".mp4",store=await privateBucket(db);
 await store.upload(path,bytes,{contentType:"video/mp4",upsert:false,cacheControl:"0"});
 const obj=await store.download(path);if(obj.error||!obj.data||obj.data.size!==bytes.length||obj.data.type.split(";")[0]!=="video/mp4"||createHash("sha256").update(Buffer.from(await obj.data.arrayBuffer())).digest("hex")!==sha)throw Error("wan_readback");
 await call("settle",{p_task:task,p_receipt:bill.hash,p_cost:bill.cost,p_sha:sha,p_bytes:bytes.length});return "settled";
}
export async function signWanCustomerVideo(db:DB,owner:string,id:string,mode:"download"|"preview"){
 if(!wanScope())return null;
 const r=await db.from(table).select("state,credits,cap_micro_usd,actual_micro_usd,receipt_hash,artifact_sha,artifact_bytes,artifact_path,request_id").eq("id",id).eq("user_id",owner).maybeSingle();
 if(r.error||!r.data)return null;const j=r.data;
 if(j.state!=="settled"||j.credits!==wanCredits||j.cap_micro_usd!==wanCap||!uuid.test(j.request_id)||!Number.isSafeInteger(j.actual_micro_usd)||j.actual_micro_usd<1||j.actual_micro_usd>wanCap||!/^[a-f0-9]{64}$/.test(j.receipt_hash)||!/^[a-f0-9]{64}$/.test(j.artifact_sha)||!Number.isSafeInteger(j.artifact_bytes)||j.artifact_bytes<1024||j.artifact_bytes>max||j.artifact_path!==owner+"/"+id+"/"+j.artifact_sha+".mp4")throw Error("wan_delivery_unverified");
 const store=await privateBucket(db),obj=await store.download(j.artifact_path);
 if(obj.error||!obj.data||obj.data.size!==j.artifact_bytes||obj.data.type.split(";")[0]!=="video/mp4"||createHash("sha256").update(Buffer.from(await obj.data.arrayBuffer())).digest("hex")!==j.artifact_sha)throw Error("wan_readback");
 const s=await store.createSignedUrl(j.artifact_path,60,{download:mode==="download"});if(s.error||!s.data?.signedUrl)throw Error("wan_sign");const u=new URL(s.data.signedUrl);if(u.origin!==origin||u.pathname!=="/storage/v1/object/sign/"+bucket+"/"+j.artifact_path||!u.searchParams.get("token"))throw Error("wan_sign_scope");
 return {id,url:u.href,expiresIn:60 as const,mode,sha256:j.artifact_sha,byteLength:j.artifact_bytes};
}

async function main(){
 if(!wanAdmission()||process.argv[2]!=="one-shot")throw Error("isolated_scope_required");
 // Only allow this dated operator release; a redeploy cannot start a second task.
 if(Date.now()>Date.parse("2026-12-11T02:00:00Z"))throw Error("operator_release_expired");
 const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
 const all=await db.from(table).select("id,user_id,state,actual_micro_usd,artifact_bytes").limit(2);
 if(all.error||!all.data||all.data.some(r=>r.id!==pilotId))throw Error("isolated_queue_scope");
 const users=await db.auth.admin.listUsers({page:1,perPage:100});
 if(users.error||users.data.users.length>=100)throw Error("fixture_lookup");
 let user=users.data.users.find(u=>u.email===fixtureEmail);
 if(!user){
  if(all.data.length)throw Error("fixture_missing");
  const created=await db.auth.admin.createUser({email:fixtureEmail,password:randomBytes(32).toString("base64url"),email_confirm:true,app_metadata:{crelavo_fixture:fixtureTag}});
  if(created.error||!created.data.user)throw Error("fixture_create");user=created.data.user;
 }
 if(user.email!==fixtureEmail||user.app_metadata?.crelavo_fixture!==fixtureTag||!user.email_confirmed_at||!uuid.test(user.id))throw Error("fixture_scope");
 const owner=user.id;
 if(all.data.some(r=>r.user_id!==owner))throw Error("fixture_conflict");
 if(all.data[0]?.state==="settled"){console.log(JSON.stringify({state:"already_settled",costMicroUSD:all.data[0].actual_micro_usd,bytes:all.data[0].artifact_bytes,providerRequests:0}));return;}
 if(all.data[0]&&["cancelled","claimed","reconcile_required"].includes(all.data[0].state))throw Error("existing_terminal_or_review");
 if(!await wanPolicy(db))throw Error("isolated_policy_closed");
 if(!all.data.length){
  // Check provider price and bucket before creating even a fixture reservation.
  const prices=await json("https://api.fal.ai/v1/models/pricing?endpoint_id="+encodeURIComponent(model),{headers:{Authorization:"Key "+e.FAL_KEY}}),price=prices.prices?.[0],p=Number(price?.unit_price);
  if(prices.prices?.length!==1||prices.has_more||price.endpoint_id!==model||price.currency!=="USD"||price.unit!=="videos"||!(typeof price.unit_price==="number"||typeof price.unit_price==="string"&&/^\d+(\.\d{1,9})?$/.test(price.unit_price))||!Number.isFinite(p)||p<=0||p>.1)throw Error("price_review");
  await privateBucket(db);
  const profile=await db.from("profiles").select("id,email,role").eq("id",owner).maybeSingle();
  if(profile.error||profile.data&&(profile.data.email!==fixtureEmail||profile.data.role!=="user"))throw Error("fixture_profile");
  if(!profile.data){const r=await db.from("profiles").insert({id:owner,email:fixtureEmail,role:"user",full_name:"Isolated Wan acceptance"});if(r.error)throw Error("fixture_profile_create");}
  const w=await db.from("credit_balances").select("balance,reserved,rolled_over_credits,current_subscription_credits,topup_credits,bonus_credits").eq("user_id",owner).maybeSingle();
  if(w.error||w.data&&(w.data.reserved!==0||w.data.rolled_over_credits!==0||w.data.current_subscription_credits!==0||w.data.topup_credits!==0||![0,200].includes(w.data.balance)||w.data.bonus_credits!==w.data.balance))throw Error("fixture_wallet");
  if(!w.data||w.data.balance===0){const r=await db.from("credit_balances").upsert({user_id:owner,balance:200,reserved:0,rolled_over_credits:0,current_subscription_credits:0,topup_credits:0,bonus_credits:200,billing_cycle_ends_at:null,topup_expires_at:null},{onConflict:"user_id"});if(r.error)throw Error("fixture_seed");}
  const result=await wanTransition(db,owner,pilotId,wanHash(owner,prompt),"reserve",{p_prompt:prompt});if(result.state!=="reserved")throw Error("fixture_reserve");
 }
 for(let i=0;i<45;i++){
  const state=await wanCustomerTick(db,owner);
  console.log(JSON.stringify({state,scope:"isolated_one_wan",capMicroUSD:wanCap}));
  if(state==="settled"){
   const delivery=await signWanCustomerVideo(db,owner,pilotId,"download");if(!delivery)throw Error("delivery_missing");
   const row=await db.from(table).select("actual_micro_usd,artifact_bytes,state").eq("id",pilotId).eq("user_id",owner).single();
   const w=await db.from("credit_balances").select("balance,reserved,bonus_credits").eq("user_id",owner).single();
   if(row.error||w.error||w.data.balance!==0||w.data.reserved!==0||w.data.bonus_credits!==0)throw Error("fixture_settlement_review");
   console.log(JSON.stringify({state:"wan_customer_acceptance_passed",costMicroUSD:row.data.actual_micro_usd,bytes:row.data.artifact_bytes,creditsSpent:200,signedDelivery:true}));return;
  }
  if(state==="refunded")return;
  if(!["submitted","processing","billing_pending"].includes(state))throw Error("pilot_review_"+state);
  await new Promise(r=>setTimeout(r,10000));
 }
 console.log(JSON.stringify({state:"original_task_pending",noNewSubmission:true}));
}
main().catch(err=>{console.error(/^[a-z0-9_]+$/i.test(String(err?.message))?err.message:"wan_pilot_review");process.exitCode=1;});
