import {createHash} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
import {trainer,inference,trainerInput,checkTrainingPrice,verifyTrainingWeights,trainingTrigger} from "../src/lib/studio-agent/influencer-training-contract.ts";
import {upscaleProductionWorkerScope} from "../src/lib/studio-video-edit-worker-config.ts";
const e=process.env,origin="https://yahegfagwxvixjnybkaw.supabase.co",bucket="studio-private",sha=b=>createHash("sha256").update(b).digest("hex"),uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const ok=r=>{if(r.error||r.data==null)throw Error("INFLUENCER_DB_UNCONFIRMED");return r.data};
const urlScope=raw=>{const u=new URL(raw);if(u.protocol!=="https:"||u.username||u.password||u.port||u.hash||!(u.hostname==="fal.media"||u.hostname.endsWith(".fal.media")))throw Error("INFLUENCER_MEDIA_SCOPE");return u.href;};
async function read(url,init={},limit=1000000){
 const r=await fetch(url,{...init,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(90000)});if(!r.ok||!r.body)throw Error("INFLUENCER_HTTP_UNCONFIRMED");
 const rd=r.body.getReader(),chunks=[];let n=0;try{for(;;){const v=await rd.read();if(v.done)break;n+=v.value.length;if(n>limit)throw Error("INFLUENCER_BODY_LIMIT");chunks.push(Buffer.from(v.value))}}finally{await rd.cancel().catch(()=>{})}
 return Buffer.concat(chunks,n);
}
const json=async(url,init)=>JSON.parse((await read(url,init)).toString("utf8"));
const transition=(db,j,action,extra={})=>db.rpc("studio_influencer_transition",{p_user:j.user_id,p_id:j.id,p_action:action,...extra}).then(ok);
async function verifyDraft(db,j){
 const d=ok(await db.from("studio_influencer_training_drafts").select("*").eq("id",j.draft_id).eq("user_id",j.user_id).single());
 if(d.state!=="prepared"||d.trigger_phrase!==trainingTrigger(d.id)||!Array.isArray(d.reference_proofs)||d.reference_proofs.length!==10||!Array.isArray(d.reference_ids)||d.reference_ids.length!==10||d.archive_path!==j.user_id+"/influencer-training/"+d.id+"/dataset.zip"||!/^[a-f0-9]{64}$/.test(d.archive_sha))throw Error("INFLUENCER_DRAFT_SCOPE");
 const assets=ok(await db.from("studio_assets").select("id,project_id,object_path,kind,bucket_id,content_type,metadata,byte_size").eq("user_id",j.user_id).in("id",d.reference_ids));
 if(assets.length!==10)throw Error("INFLUENCER_PERMISSION_REVIEW");
 const store=db.storage.from(bucket);
 for(const p of d.reference_proofs){
  const a=assets.find(x=>x.id===p.id);
  if(!a||!d.reference_ids.includes(p.id)||a.kind!=="reference"||a.bucket_id!==bucket||a.metadata?.permission!==true||a.metadata?.referenceKind!=="character"||!["image/png","image/jpeg","image/webp"].includes(a.content_type)||!Number.isSafeInteger(a.byte_size)||a.byte_size>10000000||!a.object_path.startsWith(j.user_id+"/"+a.project_id+"/"))throw Error("INFLUENCER_PERMISSION_REVIEW");
  const raw=ok(await store.download(a.object_path));if(raw.size!==a.byte_size||sha(Buffer.from(await raw.arrayBuffer()))!==p.sha256)throw Error("INFLUENCER_REFERENCE_CHANGED");
 }
 const archive=ok(await store.download(d.archive_path));if(archive.size!==d.archive_bytes||sha(Buffer.from(await archive.arrayBuffer()))!==d.archive_sha)throw Error("INFLUENCER_ARCHIVE_CHANGED");
 return d;
}
async function receipt(j,model,key){
 const start=Date.parse(j.claimed_at);if(!uuid.test(j.request_id)||!Number.isFinite(start)||start>Date.now()||Date.now()-start>604800000)throw Error("INFLUENCER_RECEIPT_SCOPE");
 const u=new URL("https://api.fal.ai/v1/models/billing-events");u.searchParams.set("request_id",j.request_id);u.searchParams.set("endpoint_id",model);u.searchParams.set("start",new Date(start-300000).toISOString());u.searchParams.set("end",new Date().toISOString());u.searchParams.set("limit","100");
 const r=await json(u.href,{headers:{Authorization:"Key "+key}});
 if(r.has_more!==false||r.next_cursor!==null||!Array.isArray(r.billing_events)||r.billing_events.length>1)throw Error("INFLUENCER_RECEIPT_REVIEW");
 if(!r.billing_events.length)return null;
 const v=r.billing_events[0],when=Date.parse(v.timestamp);
 if(v.request_id!==j.request_id||v.endpoint_id!==model||!Number.isFinite(when)||when<start-300000||when>Date.now()+60000||typeof v.cost_total!=="number"||!Number.isFinite(v.cost_total)||v.cost_total<0||!Number.isSafeInteger(v.cost_estimate_nano_usd)||Math.abs(v.cost_total*1e9-v.cost_estimate_nano_usd)>1)throw Error("INFLUENCER_RECEIPT_MISMATCH");
 const cost=Math.ceil(v.cost_estimate_nano_usd/1000);if(cost>j.cap_micro_usd)throw Error("INFLUENCER_COST_REVIEW");return {cost,hash:sha(Buffer.from(JSON.stringify(v)))};
}
async function archiveOutput(db,j,bytes,kind){
 const store=db.storage.from(bucket),manifest=[],hash=sha(bytes),chunk=8000000;
 for(let offset=0;offset<bytes.length;offset+=chunk){
  const b=bytes.subarray(offset,offset+chunk),h=sha(b),part=manifest.length,path=j.user_id+"/influencer-model/"+j.id+"/"+String(part).padStart(2,"0")+"-"+h+(kind==="image"?".png":".bin");
  const r=await store.upload(path,b,{contentType:kind==="image"?"image/png":"application/octet-stream",upsert:false,cacheControl:"0"});
  const saved=await store.download(path);if(saved.error||!saved.data||saved.data.size!==b.length||sha(Buffer.from(await saved.data.arrayBuffer()))!==h)throw Error("INFLUENCER_ARTIFACT_READBACK");
  manifest.push({path,bytes:b.length,sha256:h});
 }
 return {hash,manifest};
}
export async function influencerTick(){
 if(e.CRELAVO_INFLUENCER_PAID_ENABLED!=="1"||!upscaleProductionWorkerScope(e)||!e.SUPABASE_SERVICE_ROLE_KEY||!e.FAL_KEY||!e.FAL_BILLING_KEY)return "disabled";
 const db=createClient(origin,e.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const policy=ok(await db.from("studio_influencer_policy").select("enabled").eq("singleton",true).single());if(!policy.enabled)return "disabled";
 const jobs=ok(await db.from("studio_influencer_jobs").select("*").in("state",["reserved","claimed","submitted","review"]).limit(2));
 if(jobs.length>1)throw Error("INFLUENCER_SINGLE_FLIGHT");if(!jobs.length)return "idle";const j=jobs[0],model=j.kind==="train"?trainer:inference;
 if(!uuid.test(j.id)||!uuid.test(j.user_id)||!uuid.test(j.draft_id)||!(j.kind==="train"&&j.credits===1000&&j.cap_micro_usd===2400000||j.kind==="image"&&j.credits===100&&j.cap_micro_usd===50000))throw Error("INFLUENCER_JOB_SCOPE");
 if(j.state==="claimed"||j.state==="review")return "review";
 const auth={Authorization:"Key "+e.FAL_KEY};
 const b=ok(await db.storage.getBucket(bucket));if(b.public!==false)throw Error("INFLUENCER_PRIVATE_BUCKET");
 if(j.state==="reserved"){
  if(Date.parse(j.expires_at)<=Date.now()){await transition(db,j,"cancel");return "expired_refunded"}
  const u=await db.auth.admin.getUserById(j.user_id);if(u.error||!u.data.user?.email_confirmed_at){await transition(db,j,"cancel");return "owner_refunded"}
  let d;try{d=await verifyDraft(db,j)}catch{await transition(db,j,"cancel");return "permission_refunded"}
  const pr=await json("https://api.fal.ai/v1/models/pricing?endpoint_id="+encodeURIComponent(model),{headers:auth}),p=pr.prices?.[0];
  if(pr.has_more||pr.prices?.length!==1||!(j.kind==="train"?checkTrainingPrice(p):p?.endpoint_id===model&&p.currency==="USD"&&p.unit==="megapixels"&&typeof p.unit_price==="number"&&p.unit_price>0&&p.unit_price<=.035))return "price_review";
  let input;
  if(j.kind==="train"){
   const signed=ok(await db.storage.from(bucket).createSignedUrl(d.archive_path,3600));input=trainerInput(d.id,signed.signedUrl);
  }else{
   const t=ok(await db.from("studio_influencer_jobs").select("provider_weight_url,artifact_sha,artifact_bytes").eq("id",j.model_job_id).eq("draft_id",j.draft_id).eq("user_id",j.user_id).eq("kind","train").eq("state","settled").single());
   if(!/^[a-f0-9]{64}$/.test(t.artifact_sha??"")||!Number.isSafeInteger(t.artifact_bytes))throw Error("INFLUENCER_MODEL_SCOPE");
   const weight=urlScope(t.provider_weight_url);
   // Recheck exact provider weight before allowing paid reuse, not a user URL.
   const raw=await read(weight,{},250000000);if(raw.length!==t.artifact_bytes||sha(raw)!==t.artifact_sha)throw Error("INFLUENCER_MODEL_CHANGED");
   input={prompt:d.trigger_phrase+", "+j.prompt,loras:[{path:weight,scale:1}],image_size:{width:1024,height:1024},num_images:1,output_format:"png",enable_safety_checker:true};
  }
  if((await transition(db,j,"claim")).state!=="claimed")return "claim_lost";
  // A lost submission response remains claimed; never dispatch twice.
  const task=await json("https://queue.fal.run/"+model,{method:"POST",headers:{...auth,"Content-Type":"application/json"},body:JSON.stringify(input)});
  if(!uuid.test(task.request_id??""))throw Error("INFLUENCER_SUBMIT_UNCONFIRMED");
  await transition(db,j,"submit",{p_task:task.request_id});return "submitted";
 }
 if(j.state!=="submitted"||!uuid.test(j.request_id))return "review";
 const base="https://queue.fal.run/"+model+"/requests/"+j.request_id;
 const st=await json(base+"/status",{headers:auth});if(["IN_QUEUE","IN_PROGRESS"].includes(st.status))return "processing";
 if(!["COMPLETED","FAILED"].includes(st.status))return "review";
 const bill=await receipt(j,model,e.FAL_BILLING_KEY);if(!bill)return "billing_pending";
 if(st.status==="FAILED"){if(bill.cost!==0)return "charged_failure_review";await transition(db,j,"fail",{p_task:j.request_id,p_cost:0,p_receipt:bill.hash});return "refunded"}
 if(bill.cost<=0)return "billing_review";
 const result=await json(base,{headers:auth});
 let bytes,weight=null;
 if(j.kind==="train"){
  weight=urlScope(result.diffusers_lora_file?.url??"");bytes=await read(weight,{},250000000);verifyTrainingWeights(bytes);
 }else{
  if(!Array.isArray(result.images)||result.images.length!==1||!Array.isArray(result.has_nsfw_concepts)||result.has_nsfw_concepts.length!==1||result.has_nsfw_concepts[0]!==false)throw Error("INFLUENCER_IMAGE_REVIEW");
  bytes=await read(urlScope(result.images[0]?.url??""),{},8000000);
  if(bytes.length<1024||bytes.readUInt32BE(0)!==0x89504e47||bytes.subarray(12,16).toString()!=="IHDR"||bytes.readUInt32BE(16)!==1024||bytes.readUInt32BE(20)!==1024)throw Error("INFLUENCER_IMAGE_FORMAT");
 }
 const artifact=await archiveOutput(db,j,bytes,j.kind);
 await transition(db,j,"settle",{p_task:j.request_id,p_cost:bill.cost,p_receipt:bill.hash,p_sha:artifact.hash,p_bytes:bytes.length,p_manifest:artifact.manifest,p_weight_url:weight});
 return "settled";
}
