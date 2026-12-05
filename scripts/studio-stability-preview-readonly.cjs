"use strict";
// No production, provider generation, database or wallet operations.
const assert=require("node:assert/strict");
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",branch="feat/studio-live-video-settings-20261129";
const endpoint="https://api.stability.ai/v1/user/balance";
async function probe(e,send=fetch){
 const out=(state,sufficient=false)=>({state,sufficientForOneEdit:sufficient,paidDispatch:false,creditsChanged:false,actualCostVerified:false});
 if(e.VERCEL_ENV!=="preview"||e.VERCEL_GIT_COMMIT_REF!==branch||e.STUDIO_AGENT_TEST_DATABASE_URL!==origin||e.STUDIO_STABILITY_PREVIEW_READONLY!=="1")return out("disabled");
 const key=e.STUDIO_EDIT_TEST_PROVIDER_KEY?.trim();
 if(!key)return out("key_missing");
 if(key.length>4096||/[^\x21-\x7e]/.test(key))return out("key_invalid");
 try{
  const res=await send(endpoint,{method:"GET",headers:{Authorization:"Bearer "+key,Accept:"application/json"},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(12000)});
  if(!res.ok){await res.body?.cancel().catch(()=>{});return out("http_"+res.status);}
  const reader=res.body?.getReader();if(!reader)return out("balance_unconfirmed");
  let size=0;const parts=[];
  try{for(;;){const x=await reader.read();if(x.done)break;size+=x.value.length;if(size>16384)throw Error("size");parts.push(Buffer.from(x.value));}}
  finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  const data=JSON.parse(Buffer.concat(parts,size).toString("utf8"));
  if(typeof data?.credits!=="number"||!Number.isFinite(data.credits)||data.credits<0)return out("balance_unconfirmed");
  return out("balance_read",data.credits>=5);
 }catch{return out("balance_unconfirmed");}
}
async function selfTest(){
 const e={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:branch,STUDIO_AGENT_TEST_DATABASE_URL:origin,STUDIO_STABILITY_PREVIEW_READONLY:"1",STUDIO_EDIT_TEST_PROVIDER_KEY:"fixture"};
 let n=0;const send=async(u,o)=>{n++;assert.equal(u,endpoint);assert.equal(o.method,"GET");assert.equal(o.redirect,"error");assert.equal(o.headers.Authorization,"Bearer fixture");return Response.json({credits:5});};
 for(const bad of [{...e,VERCEL_ENV:"production"},{...e,VERCEL_GIT_COMMIT_REF:"main"},{...e,STUDIO_AGENT_TEST_DATABASE_URL:"https://example.com"},{...e,STUDIO_STABILITY_PREVIEW_READONLY:"0"}])assert.equal((await probe(bad,send)).state,"disabled");
 assert.equal((await probe({...e,STUDIO_EDIT_TEST_PROVIDER_KEY:""},send)).state,"key_missing");assert.equal(n,0);
 assert.deepEqual(await probe(e,send),{state:"balance_read",sufficientForOneEdit:true,paidDispatch:false,creditsChanged:false,actualCostVerified:false});
 assert.equal(n,1);assert.equal((await probe(e,async()=>Response.json({credits:4}))).sufficientForOneEdit,false);
 assert.equal((await probe(e,async()=>new Response("",{status:401}))).state,"http_401");
 assert.equal((await probe(e,async()=>Response.json({credits:-1}))).state,"balance_unconfirmed");
 assert.equal((await probe(e,async()=>new Response("x".repeat(17000)))).state,"balance_unconfirmed");
 console.log("PASS isolated Stability preview balance mock");
}
if(require.main===module)(async()=>{await selfTest();const result=await probe(process.env);console.log("STABILITY_PREVIEW_READONLY_RESULT "+JSON.stringify(result));})().catch(()=>{console.error("Stability preflight regression failed");process.exitCode=1;});
module.exports={probe};
