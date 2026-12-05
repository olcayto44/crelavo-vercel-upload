"use strict";
// Fixed synthetic, one-time test only. No customer data, wallet or production writes.
// Each paid POST is preceded by an insert-only durable claim. Never retry an uncertain call.
const {createClient}=require("@supabase/supabase-js"),{createHash}=require("node:crypto"),sharp=require("sharp"),{load}=require("./studio-agent-test-loader.cjs");
const {generateStageStabilityImage}=load("src/lib/studio-agent/image-provider.ts"),{generateStageEdit}=load("src/lib/studio-agent/stage-image-edit.ts");
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",branch="feat/studio-live-video-settings-20261129",suite="stability-acceptance-20261204-v1",table="studio_stability_pilot_receipts",bucket="studio-stability-pilot-private";
const rates={core:3,remove_background:5,erase_object:5,upscale:2};
const hash=b=>createHash("sha256").update(b).digest("hex");
async function balance(key){
 const r=await fetch("https://api.stability.ai/v1/user/balance",{method:"GET",redirect:"error",signal:AbortSignal.timeout(12000),headers:{Authorization:"Bearer "+key,Accept:"application/json"}});
 if(!r.ok||!r.body)throw Error("balance_unconfirmed");
 const rd=r.body.getReader();let n=0;const chunks=[];
 try{for(;;){const x=await rd.read();if(x.done)break;n+=x.value.length;if(n>16384)throw Error("balance_limit");chunks.push(x.value)}}finally{await rd.cancel().catch(()=>{});rd.releaseLock()}
 const j=JSON.parse(Buffer.concat(chunks,n).toString("utf8"));
 if(typeof j.credits!=="number"||!Number.isFinite(j.credits)||j.credits<0)throw Error("balance_invalid");return j.credits;
}
async function run(e){
 if(e.VERCEL_ENV!=="preview"||e.VERCEL_GIT_COMMIT_REF!==branch||e.STUDIO_AGENT_TEST_DATABASE_URL!==origin||e.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"||e.STUDIO_STABILITY_PILOT_ONCE!==suite)return "disabled";
 const key=e.STUDIO_EDIT_TEST_PROVIDER_KEY?.trim(),dbKey=e.STUDIO_AGENT_TEST_SERVICE_KEY?.trim();if(!key||!dbKey)return "configuration_missing";
 const db=createClient(origin,dbKey,{auth:{persistSession:false,autoRefreshToken:false}});
 const first=await db.from(table).select("operation").eq("suite",suite).limit(1);if(first.error)return "journal_unavailable";if(first.data.length)return "already_attempted";
 const initial=await balance(key);if(initial<15)return "insufficient_provider_balance";
 let b=await db.storage.getBucket(bucket);
 if(b.error){const created=await db.storage.createBucket(bucket,{public:false,fileSizeLimit:12582912,allowedMimeTypes:["image/png"]});if(created.error)return "private_bucket_unavailable";b=await db.storage.getBucket(bucket);}
 if(b.error||b.data?.public!==false)return "private_bucket_unconfirmed";
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#eee6da"/><rect x="132" y="114" width="216" height="260" rx="25" fill="#165b9c"/><circle cx="361" cy="236" r="56" fill="none" stroke="#165b9c" stroke-width="28"/><rect x="35" y="397" width="68" height="68" fill="#d14230"/></svg>';
 const source=await sharp(Buffer.from(svg)).png().toBuffer(),mask=await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="black"/><rect x="22" y="385" width="95" height="95" fill="white"/></svg>')).png().toBuffer();
 const sourceId={jobId:"22222222-2222-4222-8222-222222222222",ordinal:0};
 const save=async(op,state,evidence)=>{const x=await db.from(table).update({state,evidence,completed_at:new Date().toISOString()}).eq("suite",suite).eq("operation",op).eq("state","claimed").select("operation").single();if(x.error||x.data?.operation!==op)throw Error("journal_result_unconfirmed");};
 for(const op of Object.keys(rates)){
  const before=await balance(key);if(before<rates[op])return "insufficient_remaining_balance";
  const claim=await db.from(table).insert({suite,operation:op,expected_provider_credits:rates[op]}).select("operation").single();
  if(claim.error||claim.data?.operation!==op)return "claim_denied_no_retry";
  let evidence={estimatedCredits:rates[op],customerCreditsChanged:false,actualCostVerified:false};
  try{
   const result=op==="core"?await generateStageStabilityImage({prompt:"Original fictional cobalt blue ceramic mug on a warm ivory photography studio backdrop, no text or logo",aspect:"1:1"},key):await generateStageEdit({operation:op,prompt:"",source:sourceId,...(op==="erase_object"?{mask:mask.toString("base64")}:{})},source,key);
   try{const after=await balance(key);evidence.observedAccountCreditDelta=Number((before-after).toFixed(6));}catch{evidence.balanceAfterUnconfirmed=true;}
   if(result.state!=="artifact_validated"){await save(op,"review_required",{...evidence,code:result.code,providerRequestId:result.providerRequestId??null});return "provider_review_required";}
   const bytes=result.bytes,receipt=result.receipt,path=suite+"/"+op+"-"+receipt.sha256+".png";
   if(hash(bytes)!==receipt.sha256||bytes.length>12582912)throw Error("artifact_integrity");
   evidence={...evidence,receipt,bytes:bytes.length};
   const u=await db.storage.from(bucket).upload(path,bytes,{contentType:"image/png",upsert:false});if(u.error)throw Error("private_upload_unconfirmed");
   const read=await db.storage.from(bucket).download(path);if(read.error||hash(Buffer.from(await read.data.arrayBuffer()))!==receipt.sha256)throw Error("readback_unconfirmed");
   const signed=await db.storage.from(bucket).createSignedUrl(path,60);if(signed.error)throw Error("signed_access_unconfirmed");
   const url=new URL(signed.data.signedUrl);if(url.origin!==origin||url.pathname!=="/storage/v1/object/sign/"+bucket+"/"+path||!url.searchParams.has("token"))throw Error("signed_scope");
   const fetched=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(15000)});if(!fetched.ok||hash(Buffer.from(await fetched.arrayBuffer()))!==receipt.sha256)throw Error("signed_read_unconfirmed");
   await save(op,"artifact_verified",{...evidence,path,privateReadback:true,signedReadback:true,semanticReviewRequired:true});
  }catch{await save(op,"review_required",{...evidence,code:"attempt_or_delivery_unconfirmed"});return "review_required";}
 }
 return "all_artifacts_verified_cost_review_pending";
}
if(require.main===module)run(process.env).then(state=>console.log("STABILITY_PILOT_STATE "+state)).catch(()=>console.log("STABILITY_PILOT_STATE unconfirmed_no_retry"));
