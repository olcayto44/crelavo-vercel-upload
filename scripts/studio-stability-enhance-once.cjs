"use strict";
// Explicit one-off isolated acceptance. Never replay a claimed paid request.
const {createClient}=require("@supabase/supabase-js"),{createHash}=require("node:crypto"),sharp=require("sharp");
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",branch="feat/studio-live-video-settings-20261129",id="conservative-20261204-v1",table="studio_stability_enhance_pilot",bucket="studio-stability-pilot-private";
const hash=b=>createHash("sha256").update(b).digest("hex");
async function bounded(response,max){const reader=response.body?.getReader();if(!reader)throw Error("body");let n=0;const chunks=[];try{for(;;){const p=await reader.read();if(p.done)break;n+=p.value.length;if(n>max)throw Error("size");chunks.push(Buffer.from(p.value));}return Buffer.concat(chunks,n);}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}}
async function balance(key){const r=await fetch("https://api.stability.ai/v1/user/balance",{headers:{Authorization:"Bearer "+key,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error("balance");const j=JSON.parse((await bounded(r,16384)).toString());if(typeof j.credits!=="number"||!Number.isFinite(j.credits)||j.credits<0)throw Error("balance");return j.credits;}
async function run(e){
 if(e.VERCEL_ENV!=="preview"||e.VERCEL_GIT_COMMIT_REF!==branch||e.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"||e.STUDIO_AGENT_TEST_DATABASE_URL!==origin||e.STUDIO_STABILITY_ENHANCE_ONCE!==id)return "disabled";
 const key=e.STUDIO_EDIT_TEST_PROVIDER_KEY?.trim(),dbKey=e.STUDIO_AGENT_TEST_SERVICE_KEY?.trim();if(!key||!dbKey)return "configuration_missing";
 const db=createClient(origin,dbKey,{auth:{persistSession:false,autoRefreshToken:false}});
 const check=await db.from(table).select("id").eq("id",id).maybeSingle();if(check.error||check.data)return "unavailable_or_already_claimed";
 const before=await balance(key);if(before<40)return "insufficient_provider_balance";
 const row=await db.from("studio_stability_pilot_receipts").select("evidence").eq("suite","stability-acceptance-20261204-v1").eq("operation","core").eq("state","artifact_verified").single();
 const proof=row.data?.evidence,sha=proof?.receipt?.sha256;if(row.error||!/^[a-f0-9]{64}$/.test(sha??"")||proof.path!=="stability-acceptance-20261204-v1/core-"+sha+".png"||proof.privateReadback!==true)return "source_unverified";
 const b=await db.storage.getBucket(bucket);if(b.error||b.data.public!==false)return "bucket_unverified";
 const source=await db.storage.from(bucket).download(proof.path);if(source.error||source.data.size>12582912)return "source_unavailable";
 const original=Buffer.from(await source.data.arrayBuffer());if(hash(original)!==sha)return "source_integrity";
 const prepared=await sharp(original,{limitInputPixels:4194304,failOn:"warning"}).resize(512,512,{fit:"fill"}).jpeg({quality:45}).toBuffer();
 const form=new FormData();form.set("image",new Blob([prepared],{type:"image/jpeg"}),"source.jpg");form.set("prompt","Preserve the original cobalt blue ceramic mug and warm ivory studio backdrop, restore fine ceramic texture and natural crisp detail without changing composition");form.set("creativity","0.2");form.set("output_format","png");
 const claim=await db.from(table).insert({id}).select("id").single();if(claim.error||claim.data?.id!==id)return "claim_denied_no_retry";
 let evidence={model:"upscale/conservative",expectedProviderCredits:40,sourceSha256:sha,preparedSha256:hash(prepared),sourceWidth:512,sourceHeight:512,actualCostVerified:false,customerCreditsChanged:false};
 const save=async(state,ev)=>{const r=await db.from(table).update({state,evidence:ev,completed_at:new Date().toISOString()}).eq("id",id).eq("state","claimed").select("id").single();if(r.error||r.data?.id!==id)throw Error("receipt_not_saved");};
 try{
  const res=await fetch("https://api.stability.ai/v2beta/stable-image/upscale/conservative",{method:"POST",headers:{Authorization:"Bearer "+key,Accept:"image/*"},body:form,redirect:"error",signal:AbortSignal.timeout(120000)});
  const requestId=res.headers.get("x-request-id")??res.headers.get("request-id")??res.headers.get("x-stability-request-id");
  if(requestId&&/^[A-Za-z0-9_-]{8,160}$/.test(requestId))evidence.providerRequestId=requestId;
  if(!res.ok||res.headers.get("finish-reason")!=="SUCCESS"||!res.headers.get("content-type")?.startsWith("image/")||!evidence.providerRequestId){await res.body?.cancel().catch(()=>{});await save("review_required",{...evidence,code:"provider_http_or_receipt_"+res.status});return "provider_review_required";}
  const raw=await bounded(res,24000000),img=sharp(raw,{limitInputPixels:16777216,failOn:"warning"}),m=await img.metadata();
  if(!["png","jpeg","webp"].includes(m.format??"")||!m.width||!m.height||m.width<=512||m.height<=512||m.width>4096||m.height>4096||Math.abs(m.width/m.height-1)>.03||(m.pages??1)!==1)throw Error("geometry");
  const bytes=await img.png().toBuffer();if(bytes.length>12582912)throw Error("output_limit");
  const sha256=hash(bytes),path=id+"/"+sha256+".png";
  evidence={...evidence,sha256,width:m.width,height:m.height,bytes:bytes.length};
  const upload=await db.storage.from(bucket).upload(path,bytes,{contentType:"image/png",upsert:false});if(upload.error)throw Error("upload");
  const downloaded=await db.storage.from(bucket).download(path);if(downloaded.error||downloaded.data.size!==bytes.length||hash(Buffer.from(await downloaded.data.arrayBuffer()))!==sha256)throw Error("readback");
  const signed=await db.storage.from(bucket).createSignedUrl(path,60);if(signed.error)throw Error("signed");
  const u=new URL(signed.data.signedUrl);if(u.origin!==origin||u.pathname!=="/storage/v1/object/sign/"+bucket+"/"+path||!u.searchParams.get("token"))throw Error("signed_scope");
  const fetched=await fetch(u,{redirect:"error",signal:AbortSignal.timeout(15000)});if(!fetched.ok||hash(await bounded(fetched,12582912))!==sha256)throw Error("signed_read");
  try{evidence.observedAccountCreditDelta=Number((before-await balance(key)).toFixed(6));}catch{evidence.balanceAfterUnconfirmed=true;}
  await save("artifact_verified",{...evidence,path,privateReadback:true,signedReadback:true,semanticReviewRequired:true});return "artifact_verified_cost_review_pending";
 }catch{await save("review_required",{...evidence,code:"outcome_unconfirmed_no_retry"});return "review_required";}
}
run(process.env).then(s=>console.log("STABILITY_ENHANCE_RESULT "+s)).catch(()=>console.log("STABILITY_ENHANCE_RESULT unconfirmed_no_retry"));
