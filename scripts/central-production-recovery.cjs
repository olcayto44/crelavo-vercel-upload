"use strict";
const assert=require("node:assert/strict");
const origin="https://www.crelavo.com";
const lanes=["stage","expired_video","image_no_charge"];
async function run(env,transport=fetch){
 if(env.CRELAVO_CENTRAL_RECOVERY_ENABLED!=="1")return {state:"disabled",paidDispatch:false};
 const secret=env.CRELAVO_CENTRAL_RECOVERY_TOKEN??"";
 if(!/^[a-f0-9]{64}$/.test(secret))throw Error("configuration");
 const call=(suffix,token)=>transport(origin+"/api/studio/central-recovery"+suffix,{method:"POST",headers:{Authorization:"Bearer "+token,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(55000)});
 const denied=await call("?check=connection","0".repeat(64));await denied.body?.cancel();if(denied.status!==401)throw Error("negative_auth");
 const connected=await call("?check=connection",secret);
 const read=async r=>{if(!r.headers.get("content-type")?.startsWith("application/json"))throw Error("response_format");const reader=r.body?.getReader();if(!reader)throw Error("response_missing");let size=0,chunks=[];try{for(;;){const x=await reader.read();if(x.done)break;size+=x.value.length;if(size>4096)throw Error("response_limit");chunks.push(x.value)}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}return JSON.parse(Buffer.concat(chunks,size).toString("utf8"))};
 // Report only the allowlisted server diagnosis; never run recovery on a failed REST check.
 if(!connected.ok){
  const code="connection_http_"+connected.status;
  if(connected.status===503){try{const failure=await read(connected);if(failure?.state==="database_unavailable"&&failure.paidDispatch===false&&failure.creditsChanged===false&&["billing_or_quota","authorization","rate_limited","unreachable","unconfirmed"].includes(failure.reason))throw Error(code+"_"+failure.reason);}catch(err){if(/^connection_http_503_(billing_or_quota|authorization|rate_limited|unreachable|unconfirmed)$/.test(err?.message??""))throw err;}}else await connected.body?.cancel();
  throw Error(code);
 }
 const c=await read(connected);if(c.ok!==true||c.state!=="connection_verified"||c.databaseVerified!==true||c.paidDispatch!==false||c.creditsChanged!==false)throw Error("connection_unconfirmed");
 const r=await call("",secret);if(!r.ok)throw Error("recovery_http_"+r.status);
 const d=await read(r);if(d.ok!==true||d.paidDispatch!==false||!Array.isArray(d.results)||d.results.length!==3||!lanes.every((lane,i)=>d.results[i]?.lane===lane&&/^[a-z_]{1,64}$/.test(d.results[i].state)&&[0,1].includes(d.results[i].processed)))throw Error("recovery_unconfirmed");
 return {state:"recovery_verified",invalidSecretDenied:true,paidDispatch:false,results:d.results};
}
async function test(){
 const token="a".repeat(64),env={CRELAVO_CENTRAL_RECOVERY_ENABLED:"1",CRELAVO_CENTRAL_RECOVERY_TOKEN:token};let calls=0;
 const transport=async(url,o)=>{calls++;assert.equal(o.method,"POST");assert.equal(o.redirect,"error");if(o.headers.Authorization!=="Bearer "+token)return new Response(null,{status:401});if(url.includes("?check"))return Response.json({ok:true,state:"connection_verified",databaseVerified:true,paidDispatch:false,creditsChanged:false});return Response.json({ok:true,paidDispatch:false,results:lanes.map(lane=>({lane,state:"idle",processed:0}))})};
 assert.equal((await run({},transport)).state,"disabled");assert.equal(calls,0);assert.equal((await run(env,transport)).state,"recovery_verified");assert.equal(calls,3);
 await assert.rejects(()=>run(env,async()=>new Response(null,{status:200})),/negative_auth/);
 let recoveryCalls=0;
 const unavailable=async(url,o)=>{if(o.headers.Authorization!=="Bearer "+token)return new Response(null,{status:401});if(url.includes("?check"))return Response.json({ok:false,state:"database_unavailable",reason:"billing_or_quota",paidDispatch:false,creditsChanged:false},{status:503});recoveryCalls++;throw Error("unexpected_recovery")};
 await assert.rejects(()=>run(env,unavailable),/connection_http_503_billing_or_quota/);assert.equal(recoveryCalls,0);
 const legacy=async(url,o)=>{if(o.headers.Authorization!=="Bearer "+token)return new Response(null,{status:401});if(url.includes("?check"))return Response.json({ok:true,state:"connection_verified",paidDispatch:false,creditsChanged:false});recoveryCalls++;throw Error("unexpected_recovery")};
 await assert.rejects(()=>run(env,legacy),/connection_unconfirmed/);assert.equal(recoveryCalls,0);
 console.log("PASS central Railway recovery: disabled default, exact origin, negative auth, bounded reply, no retry, no paid dispatch");
}
module.exports={run};
if(require.main===module)(process.argv.includes("--self-test")?test():run(process.env).then(x=>console.log(JSON.stringify(x)))).catch(e=>{console.error("central_recovery_unconfirmed",/^(configuration|negative_auth|connection_http_\d{3}(?:_(?:billing_or_quota|authorization|rate_limited|unreachable|unconfirmed))?|recovery_http_\d{3}|connection_unconfirmed|recovery_unconfirmed|response_(format|missing|limit))$/.test(e.message)?e.message:"unconfirmed");process.exitCode=1});
