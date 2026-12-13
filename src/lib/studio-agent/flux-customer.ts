import "server-only";
import {createHash} from "node:crypto";
const sharp:typeof import("sharp").default=require("sharp");
import {supabaseAdmin} from "@/lib/supabase";
const origin="https://yahegfagwxvixjnybkaw.supabase.co",bucket="studio-final-private",table="studio_flux_customer_jobs",model="fal-ai/flux/schnell",max=12582912;
export const fluxCredits=100,fluxCap=10000;
type DB=ReturnType<typeof supabaseAdmin>;
export function fluxScope(env=process.env){return env.VERCEL_ENV==="production"&&env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")===origin&&env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"}
export function fluxAdmission(env=process.env){return fluxScope(env)&&env.CRELAVO_FLUX_CUSTOMER_ENABLED==="1"&&!!(env.FAL_API_KEY||env.FAL_KEY)?.trim()&&!!env.FAL_BILLING_KEY?.trim()&&(env.CRON_SECRET?.trim().length??0)>=24}
export function fluxHash(owner:string,prompt:string){return createHash("sha256").update(JSON.stringify({version:"flux-schnell-1024-v1",owner,prompt,credits:fluxCredits,cap:fluxCap,model,width:1024,height:1024,count:1})).digest("hex")}
const acceptanceKey="studio_flux_provider_acceptance_v1";
export async function fluxPolicy(db:DB){
 const [r,a]=await Promise.all([db.from("studio_flux_customer_policy").select("enabled,credits,cap_micro_usd,daily_micro_usd").eq("singleton",true).maybeSingle(),db.from("platform_configs").select("value").eq("key",acceptanceKey).maybeSingle()]);
 const proof=a.data?.value;
 return !r.error&&r.data?.enabled===true&&r.data.credits===fluxCredits&&r.data.cap_micro_usd===fluxCap&&r.data.daily_micro_usd===20000&&!a.error&&proof?.state==="verified"&&proof?.model===model&&proof?.requestId===process.env.CRELAVO_FLUX_ACCEPTANCE_REQUEST_ID&&Number.isSafeInteger(proof?.actualMicroUsd)&&proof.actualMicroUsd>0&&proof.actualMicroUsd<=fluxCap&&/^[a-f0-9]{64}$/.test(proof?.receiptHash??"")&&/^[a-f0-9]{64}$/.test(proof?.artifactSha256??"");
}
export async function fluxTransition(db:DB,owner:string,id:string,hash:string,action:string,extra:Record<string,unknown>={}){const r=await db.rpc("studio_flux_customer_transition",{p_user:owner,p_id:id,p_action:action,p_hash:hash,...extra});if(r.error)throw Error(r.error.message);return r.data}
async function read(url:string,options:RequestInit={},limit=250000){
 const r=await fetch(url,{...options,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error("flux_http_"+r.status);const reader=r.body?.getReader();if(!reader)throw Error("flux_body_missing");const parts:Buffer[]=[];let size=0;try{for(;;){const v=await reader.read();if(v.done)break;size+=v.value.length;if(size>limit)throw Error("flux_body_limit");parts.push(Buffer.from(v.value));}}finally{await reader.cancel().catch(()=>{})}return Buffer.concat(parts,size);
}
const json=async(url:string,options:RequestInit)=>JSON.parse((await read(url,options)).toString("utf8"));
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function verifyFluxMedia(raw:Buffer){
 if(raw.length<16||raw.length>max)throw Error("flux_artifact_invalid");
 const image=sharp(raw,{limitInputPixels:1048576,failOn:"warning"}),m=await image.metadata();
 if(m.format!=="png"||m.width!==1024||m.height!==1024||(m.pages??1)!==1)throw Error("flux_geometry_review");
 const bytes=await image.png().toBuffer();
 if(bytes.length<16||bytes.length>max)throw Error("flux_artifact_invalid");
 return {bytes,sha:createHash("sha256").update(bytes).digest("hex")};
}
export function fluxRequestBase(task:string){if(!uuid.test(task))throw Error("flux_request_scope");return "https://queue.fal.run/fal-ai/flux/requests/"+task;}
async function receipt(task:string,claimedAt:string,key:string){
 const start=Date.parse(claimedAt);if(!uuid.test(task)||!Number.isFinite(start)||start>Date.now()||Date.now()-start>604800000)throw Error("flux_billing_window");
 const u=new URL("https://api.fal.ai/v1/models/billing-events");u.searchParams.set("request_id",task);u.searchParams.set("endpoint_id",model);u.searchParams.set("start",new Date(start-300000).toISOString());u.searchParams.set("end",new Date().toISOString());u.searchParams.set("limit","100");
 const b=await json(u.href,{headers:{Authorization:"Key "+key}});
 if(b.has_more!==false||b.next_cursor!==null||!Array.isArray(b.billing_events)||b.billing_events.length>1)throw Error("flux_receipt_review");
 if(!b.billing_events.length)return null;
 const v=b.billing_events[0],when=Date.parse(v.timestamp);
 if(v.request_id!==task||v.endpoint_id!==model||!Number.isFinite(when)||when<start-300000||when>Date.now()+60000||typeof v.cost_total!=="number"||!Number.isFinite(v.cost_total)||v.cost_total<0||!Number.isSafeInteger(v.cost_estimate_nano_usd)||Math.abs(v.cost_total*1e9-v.cost_estimate_nano_usd)>1)throw Error("flux_receipt_mismatch");
 const cost=Math.ceil(v.cost_estimate_nano_usd/1000);if(cost>fluxCap)throw Error("flux_cost_review");
 return {cost,hash:createHash("sha256").update(JSON.stringify(v)).digest("hex")};
}
async function privateBucket(db:DB){const b=await db.storage.getBucket(bucket);if(b.error||b.data?.public!==false||(b.data.allowed_mime_types!=null&&!b.data.allowed_mime_types.includes("image/png")))throw Error("flux_storage_unverified");return db.storage.from(bucket)}
export async function fluxCustomerTick(){
 if(!fluxScope())return "disabled";
 const db=supabaseAdmin(),q=await db.from(table).select("*").in("state",["reserved","claimed","submitted","reconcile_required"]).order("created_at").limit(1);
 if(q.error)throw Error("flux_queue_unavailable");const j=q.data?.[0];if(!j)return "idle";
 const owner=j.user_id,id=j.id,hash=j.plan_hash;
 if(!uuid.test(owner)||!uuid.test(id)||j.credits!==fluxCredits||j.cap_micro_usd!==fluxCap||hash!==fluxHash(owner,j.prompt))throw Error("flux_job_scope");
 const call=(action:string,extra:Record<string,unknown>={})=>fluxTransition(db,owner,id,hash,action,extra);
 if(j.state==="claimed"||j.state==="reconcile_required")return "review_required";
 const key=(process.env.FAL_API_KEY||process.env.FAL_KEY)?.trim(),billing=process.env.FAL_BILLING_KEY?.trim();
 if(j.state==="reserved"){
  if(Date.parse(j.expires_at)<=Date.now()){await call("cancel");return "expired_refunded"}
  if(!fluxAdmission()||!await fluxPolicy(db)||!key||!billing)return "admission_disabled";
  const auth={Authorization:"Key "+key};const prices=await json("https://api.fal.ai/v1/models/pricing?endpoint_id="+encodeURIComponent(model),{headers:auth}),price=prices.prices?.[0];
  if(prices.prices?.length!==1||prices.has_more||price.endpoint_id!==model||price.currency!=="USD"||price.unit!=="megapixels"||typeof price.unit_price!=="number"||price.unit_price<=0||price.unit_price>.005)return "price_review";
  const user=await db.auth.admin.getUserById(owner);if(user.error||!user.data.user?.email_confirmed_at){await call("cancel");return "owner_unverified_refunded";}
  await privateBucket(db);const claim=await call("claim");if(claim.state!=="claimed")return "not_claimed";
  const task=await json("https://queue.fal.run/"+model,{method:"POST",headers:{...auth,"Content-Type":"application/json"},body:JSON.stringify({prompt:j.prompt,image_size:{width:1024,height:1024},num_images:1,num_inference_steps:4,enable_safety_checker:true,output_format:"png",sync_mode:false})});
  if(typeof task.request_id!=="string"||!uuid.test(task.request_id))throw Error("flux_submit_unconfirmed");
  await call("submit",{p_task:task.request_id});return "submitted";
 }
 if(j.state!=="submitted"||!key||!billing||!uuid.test(j.request_id))return "review_required";
 const auth={Authorization:"Key "+key},task=j.request_id,base=fluxRequestBase(task);
 const state=await json(base+"/status",{headers:auth});if(["IN_QUEUE","IN_PROGRESS"].includes(state.status))return "processing";
 if(!["COMPLETED","FAILED"].includes(state.status))return "review_required";
 const bill=await receipt(task,j.claimed_at,billing);if(!bill)return "billing_pending";
 if(state.status==="FAILED"){if(bill.cost!==0)return "charged_failure_review";await call("fail",{p_task:task,p_receipt:bill.hash,p_cost:0});return "refunded"}
 if(bill.cost<=0)return "billing_review";
 const out=await json(base,{headers:auth});
 if(!Array.isArray(out.images)||out.images.length!==1||!Array.isArray(out.has_nsfw_concepts)||out.has_nsfw_concepts.length!==1||out.has_nsfw_concepts[0]!==false)throw Error("flux_output_review");
 const u=new URL(out.images[0]?.url??"");
 if(u.protocol!=="https:"||u.username||u.password||u.port||!(u.hostname.endsWith(".fal.media")||u.hostname==="fal.media"))throw Error("flux_output_host");
 const {bytes,sha}=await verifyFluxMedia(await read(u.href,{},max)),path="flux/"+owner+"/"+id+"/"+sha+".png",store=await privateBucket(db);
 await store.upload(path,bytes,{contentType:"image/png",upsert:false,cacheControl:"0"});
 const obj=await store.download(path);if(obj.error||!obj.data||obj.data.size!==bytes.length||obj.data.type.split(";")[0]!=="image/png"||createHash("sha256").update(Buffer.from(await obj.data.arrayBuffer())).digest("hex")!==sha)throw Error("flux_readback");
 await call("settle",{p_task:task,p_receipt:bill.hash,p_cost:bill.cost,p_sha:sha,p_bytes:bytes.length});return "settled";
}
export async function signFluxCustomerImage(db:DB,owner:string,id:string,mode:"download"|"preview"){
 if(!fluxScope())return null;
 const r=await db.from(table).select("state,credits,cap_micro_usd,actual_micro_usd,receipt_hash,artifact_sha,artifact_bytes,artifact_path,request_id").eq("id",id).eq("user_id",owner).maybeSingle();
 if(r.error||!r.data)return null;const j=r.data;
 if(j.state!=="settled"||j.credits!==fluxCredits||j.cap_micro_usd!==fluxCap||!uuid.test(j.request_id)||!Number.isSafeInteger(j.actual_micro_usd)||j.actual_micro_usd<1||j.actual_micro_usd>fluxCap||!/^[a-f0-9]{64}$/.test(j.receipt_hash)||!/^[a-f0-9]{64}$/.test(j.artifact_sha)||!Number.isSafeInteger(j.artifact_bytes)||j.artifact_bytes<16||j.artifact_bytes>max||j.artifact_path!=="flux/"+owner+"/"+id+"/"+j.artifact_sha+".png")throw Error("flux_delivery_unverified");
 const store=await privateBucket(db),obj=await store.download(j.artifact_path);
 if(obj.error||!obj.data||obj.data.size!==j.artifact_bytes||obj.data.type.split(";")[0]!=="image/png"||createHash("sha256").update(Buffer.from(await obj.data.arrayBuffer())).digest("hex")!==j.artifact_sha)throw Error("flux_readback");
 const s=await store.createSignedUrl(j.artifact_path,60,{download:mode==="download"});if(s.error||!s.data?.signedUrl)throw Error("flux_sign");const u=new URL(s.data.signedUrl);if(u.origin!==origin||u.pathname!=="/storage/v1/object/sign/"+bucket+"/"+j.artifact_path||!u.searchParams.get("token"))throw Error("flux_sign_scope");
 return {id,url:u.href,expiresIn:60 as const,mode,sha256:j.artifact_sha,byteLength:j.artifact_bytes};
}

/** Read-only acceptance of the exact synthetic test request from the configured account.
 * No new provider job, no customer reservation, no synthetic billing record. */
export async function recordFluxAcceptanceEvidence(db:DB=supabaseAdmin()){
 const id=process.env.CRELAVO_FLUX_ACCEPTANCE_REQUEST_ID?.trim(),key=(process.env.FAL_API_KEY||process.env.FAL_KEY)?.trim(),billing=process.env.FAL_BILLING_KEY?.trim();
 if(!fluxScope()||!id||!uuid.test(id)||id[14]!=="7"||!key||!billing)return;
 const prior=await db.from("platform_configs").select("value").eq("key",acceptanceKey).maybeSingle();
 if(prior.error)throw Error("flux_acceptance_read");
 if(prior.data?.value?.state==="verified"&&prior.data.value.requestId===id)return;
 const start=new Date(parseInt(id.replace(/-/g,"").slice(0,12),16)).toISOString();
 const bill=await receipt(id,start,billing);if(!bill||bill.cost<=0)return;
 const result=await json(fluxRequestBase(id),{headers:{Authorization:"Key "+key}});
 if(result.prompt!=="A simple blue ceramic vase on a white studio background, synthetic test image, no people, no text"||!Array.isArray(result.images)||result.images.length!==1||!Array.isArray(result.has_nsfw_concepts)||result.has_nsfw_concepts.length!==1||result.has_nsfw_concepts[0]!==false)throw Error("flux_acceptance_result");
 const url=new URL(result.images[0]?.url??"");
 if(url.protocol!=="https:"||url.username||url.password||url.port||!(url.hostname==="fal.media"||url.hostname.endsWith(".fal.media")))throw Error("flux_acceptance_host");
 const artifact=await verifyFluxMedia(await read(url.href,{},max));
 const saved=await db.from("platform_configs").upsert({key:acceptanceKey,value:{state:"verified",model,requestId:id,actualMicroUsd:bill.cost,receiptHash:bill.hash,artifactSha256:artifact.sha,byteLength:artifact.bytes.length,checkedAt:new Date().toISOString(),verification:"provider_only_no_customer_charge"},description:"Independent Fal billing and PNG evidence from exact synthetic test; not a customer settlement",updated_at:new Date().toISOString()},{onConflict:"key"});
 if(saved.error)throw Error("flux_acceptance_write");
}
