// Read-only provider pricing; no inference, no credit mutation, no new customer data.
const {spawnSync}=require("node:child_process");
const e=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
if(e.VERCEL_ENV==="production"||e.RAILWAY_ENVIRONMENT_NAME!=="staging"||e.MODEL_MEDIA_TEST_DATABASE_URL!==origin||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==origin||e.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE_PAID!=="0"||e.CRELAVO_VIDEO_ISOLATED_ENHANCE!=="special-read-only"||!e.FAL_KEY||!e.FAL_BILLING_KEY)throw Error("GUARD");
const models=["topaz/denoise/video","topaz/upscale/video/precision","bria/video/background-removal","bria/video/background-removal/v3","fal-ai/void-video-inpainting","fal-ai/elevenlabs/speech-to-text/scribe-v2"];
async function json(url,key){const r=await fetch(url,{method:"GET",redirect:"error",signal:AbortSignal.timeout(15000),headers:{Authorization:"Key "+key}});if(!r.ok||!r.body)throw Error("HTTP_"+r.status);const reader=r.body.getReader(),a=[];let n=0;try{for(;;){const p=await reader.read();if(p.done)break;n+=p.value.length;if(n>500000)throw Error("LIMIT");a.push(p.value)}}finally{await reader.cancel().catch(()=>{})}return JSON.parse(Buffer.concat(a).toString("utf8"));}
async function main(){
 for(const model of models){
  try{const url=new URL("https://api.fal.ai/v1/models/pricing");url.searchParams.set("endpoint_id",model);const data=await json(url,e.FAL_KEY),p=data.prices?.[0];
   if(data.prices?.length!==1||p?.endpoint_id!==model||p.currency!=="USD"||!Number.isFinite(p.unit_price)||p.unit_price<=0||typeof p.unit!=="string"||!/^[a-zA-Z0-9_ /.-]{1,60}$/.test(p.unit)||data.has_more!==false||data.next_cursor!==null)throw Error("SCHEMA");
   console.log("SPECIAL_PRICE "+JSON.stringify({model,unit:p.unit,unitPrice:p.unit_price,pricingRead:true,paidRequests:0}));
  }catch(err){console.log("SPECIAL_PRICE "+JSON.stringify({model,pricingRead:false,reason:/^(HTTP_[0-9]{3}|LIMIT|SCHEMA)$/.test(err.message)?err.message:"REVIEW"}))}
 }
 const t=spawnSync(process.execPath,["scripts/studio-video-edit-special-media-test.mjs"],{encoding:"utf8",timeout:240000,maxBuffer:1000000});
 if(t.status!==0)throw Error("MEDIA_FIXTURE_REVIEW");
 console.log(t.stdout.trim());console.log("SPECIAL_PREFLIGHT "+JSON.stringify({localMediaTests:true,paidRequests:0,customerActivation:false}));
}
main().catch(err=>{console.error("SPECIAL_PREFLIGHT "+(/^[A-Z_]+$/.test(err.message)?err.message:"REVIEW"));process.exitCode=1});
