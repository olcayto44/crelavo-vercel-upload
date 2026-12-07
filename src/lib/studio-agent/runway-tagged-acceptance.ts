import "server-only";
import {createHash} from "node:crypto";
import {verifyRunwayMedia,readRunwayReceipt,runwayUsageTag} from "./runway-customer";
import {supabaseAdmin} from "@/lib/supabase";
const origin="https://yahegfagwxvixjnybkaw.supabase.co",table="studio_runway_tagged_acceptance",api="https://api.dev.runwayml.com/v1",cap=600000;
const hosts=new Set(["dnznrvs05pmza.cloudfront.net","dnf8butk8bbsy.cloudfront.net","d1y6zccyuj4x6c.cloudfront.net","d1zxmob2olb5kh.cloudfront.net","d2jqrm6oza8nb6.cloudfront.net"]);
async function read(url:string,options:RequestInit={},limit=250000){
 const res=await fetch(url,{...options,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(18000)});
 if(!res.ok)throw Error("http_"+res.status);
 const reader=res.body?.getReader();if(!reader)throw Error("body_missing");
 const chunks:Buffer[]=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit)throw Error("body_limit");chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
 return Buffer.concat(chunks,size);
}
const json=async(url:string,options:RequestInit)=>JSON.parse((await read(url,options)).toString("utf8"));
export async function runwayTaggedAcceptance(){
 if(process.env.VERCEL_ENV!=="production"||process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,"")!==origin||process.env.CRELAVO_RUNWAY_TAGGED_ACCEPTANCE!=="1"||!process.env.RUNWAY_API_KEY?.trim())return "disabled";
 const db=supabaseAdmin(),headers={Authorization:"Bearer "+process.env.RUNWAY_API_KEY,"X-Runway-Version":"2024-11-06","Content-Type":"application/json"};
 const row=await db.from(table).select("state,request_id,expires_at,cap_micro_usd,claimed_at,evidence").eq("singleton",true).maybeSingle();
 if(row.error||!row.data||row.data.cap_micro_usd!==cap)return "inactive";
 const prior=row.data,pilotId="eda61530-5d38-4d65-aed9-1e21d38fa525";let from:string|null=null,id:string|null=prior.request_id;
 async function save(state:string,fields:Record<string,unknown>,expected:string){
  const r=await db.from(table).update({state,...fields}).eq("singleton",true).eq("state",expected).select("singleton").maybeSingle();
  if(r.error||!r.data)throw Error("save_unconfirmed");
 }
 try{
  if(prior.state==="pending"){
   const org=await json(api+"/organization",{headers});if(!Number.isSafeInteger(org.creditBalance)||org.creditBalance<60||!org.tier?.models?.["gen4.5"])return "balance_review";
   if(Date.parse(prior.expires_at)<=Date.now())return "expired";
   const claimed=await db.from(table).update({state:"claimed",claimed_at:new Date().toISOString()}).eq("singleton",true).eq("state","pending").gt("expires_at",new Date().toISOString()).eq("cap_micro_usd",cap).select("singleton").maybeSingle();
   if(claimed.error||!claimed.data)return "not_claimed";from="claimed";
   const task=await json(api+"/text_to_video",{method:"POST",headers:{...headers,"X-Runway-Tags":runwayUsageTag(pilotId)},body:JSON.stringify({model:"gen4.5",ratio:"1280:720",duration:5,promptText:"A cobalt blue ceramic mug slowly rotates on an ivory tabletop, soft daylight, fixed camera, no text."})});
   if(typeof task.id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(task.id))throw Error("task_id_unconfirmed");
   id=task.id;await save("submitted",{request_id:id,evidence:{model:"gen4.5",seconds:5,estimated_micro_usd:cap,billing_state:"receipt_pending"}},"claimed");return "submitted";
  }
  if(prior.state==="artifact_validated"&&id&&prior.evidence?.billing_state!=="verified"){
   const bill=await readRunwayReceipt(pilotId,prior.claimed_at,process.env.RUNWAY_API_KEY!);if(!bill)return "billing_pending";
   await save("artifact_validated",{evidence:{...prior.evidence,billing_state:"verified",actual_micro_usd:bill.cost,receipt_hash:bill.hash,tag:runwayUsageTag(pilotId)}},"artifact_validated");return "billing_verified";
  }
  if(prior.state!=="submitted"||!id)return "inactive";
  const task=await json(api+"/tasks/"+encodeURIComponent(id),{headers});
  if(task.id!==id)throw Error("task_mismatch");
  if(["PENDING","RUNNING","THROTTLED"].includes(task.status))return "processing";
  if(task.status!=="SUCCEEDED"){await save("review",{completed_at:new Date().toISOString(),evidence:{code:"task_status_review",automatic_retry:false}},"submitted");return "review";}
  const claim=await db.from(table).update({state:"reading"}).eq("singleton",true).eq("state","submitted").eq("request_id",id).select("singleton").maybeSingle();
  if(claim.error||!claim.data)return "not_claimed";from="reading";
  if(!Array.isArray(task.output)||task.output.length!==1||typeof task.output[0]!=="string")throw Error("output_scope");
  const u=new URL(task.output[0]);if(u.protocol!=="https:"||u.username||u.password||u.port||!hosts.has(u.hostname))throw Error("output_host_review");
  const bytes=await read(u.href,{},50*1024*1024);if(bytes.length<1024||bytes.subarray(4,8).toString()!=="ftyp")throw Error("mp4_container_invalid");
  const hash=await verifyRunwayMedia(bytes),bucket="studio-video-live-private",key="acceptance/runway-tagged-gen45/"+id+"/"+hash+".mp4",meta=await db.storage.getBucket(bucket);
  if(meta.error||meta.data?.public!==false||Number(meta.data.file_size_limit)!==50*1024*1024)throw Error("private_bucket_unverified");
  const store=db.storage.from(bucket),put=await store.upload(key,bytes,{contentType:"video/mp4",upsert:false});if(put.error)throw Error("private_upload_failed");
  const signed=await store.createSignedUrl(key,60);if(signed.error||!signed.data?.signedUrl)throw Error("private_sign_failed");
  const su=new URL(signed.data.signedUrl);if(su.origin!==origin||su.pathname!=="/storage/v1/object/sign/"+bucket+"/"+key||!su.searchParams.get("token"))throw Error("signed_scope");
  const downloaded=await read(su.href,{},50*1024*1024);if(createHash("sha256").update(downloaded).digest("hex")!==hash)throw Error("signed_hash_mismatch");
  await save("artifact_validated",{completed_at:new Date().toISOString(),evidence:{model:"gen4.5",request_id:id,estimated_micro_usd:cap,billing_state:"receipt_pending",private_path:key,bytes:bytes.length,sha256:hash,signed_delivery:true,geometry_state:"verified_1280x720_5s",tag:runwayUsageTag(pilotId)}},"reading");return "artifact_validated";
 }catch(err){
  const message=err instanceof Error&&/^[a-z0-9_]{1,80}$/.test(err.message)?err.message:"review_required";
  if(from){try{await save("review",{completed_at:new Date().toISOString(),request_id:id,evidence:{code:message,automatic_retry:false}},from);}catch{}}
  return "review";
 }
}
