"use strict";
const TEST_ORIGIN="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const ENDPOINT="https://api.stability.ai/v1/user/balance";
async function probe(env,transport=fetch){
 const result=(state,sufficientForOneEdit=false)=>({state,sufficientForOneEdit,actualCostVerified:false,dispatchEnabled:false});
 if(env.STUDIO_IMAGE_WORKER_READ_PREFLIGHT!=="1"||env.RAILWAY_ENVIRONMENT_NAME!=="staging"||env.MODEL_MEDIA_TEST_DATABASE_URL!==TEST_ORIGIN||env.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==TEST_ORIGIN||env.VERCEL_ENV==="production")return result("disabled");
 const key=(env.STUDIO_EDIT_TEST_PROVIDER_KEY??"").trim();
 if(!key)return result("key_missing");
 if(key.length>4096||/[^\x21-\x7e]/.test(key))return result("key_invalid");
 try{
  const response=await transport(ENDPOINT,{method:"GET",headers:{Authorization:"Bearer "+key,Accept:"application/json"},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(12000)});
  if(!response.ok){await response.body?.cancel().catch(()=>{});return result("http_"+response.status);}
  const reader=response.body?.getReader();if(!reader)return result("balance_unconfirmed");
  const chunks=[];let size=0;
  try{for(;;){const p=await reader.read();if(p.done)break;size+=p.value.length;if(size>16384)throw Error("response_size");chunks.push(Buffer.from(p.value));}}
  finally{await reader.cancel().catch(()=>{});}
  const data=JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if(typeof data?.credits!=="number"||!Number.isFinite(data.credits)||data.credits<0)return result("balance_unconfirmed");
  return result("balance_read",data.credits>=5);
 }catch{return result("balance_unconfirmed");}
}
module.exports={probe};
if(require.main===module){
 if(process.argv.length!==3||process.argv[2]!=="--read-only-preflight"){console.log("image provider preflight: disabled");}
 else probe(process.env).then(r=>{console.log(JSON.stringify(r));if(r.state!=="balance_read"||!r.sufficientForOneEdit)process.exitCode=1;}).catch(()=>{console.error("image provider preflight: unconfirmed");process.exitCode=1;});
}
