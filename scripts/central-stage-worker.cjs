"use strict";
const assert=require("node:assert/strict");
async function tick(env,transport=fetch){
 if(env.CRELAVO_STAGE_RAILWAY_WORKER_ENABLED!=="1")return {state:"disabled",processed:0};
 if(env.RAILWAY_ENVIRONMENT_NAME!=="staging")throw Error("staging_required");
 const origin=String(env.CRELAVO_STAGE_WORKER_ORIGIN||"");
 const url=new URL(origin);
 if(url.origin!==origin||url.protocol!=="https:"||!/^crelavo-[a-z0-9]+-olcaytoo44\.vercel\.app$/.test(url.hostname))throw Error("preview_origin_required");
 const secret=String(env.CRELAVO_STAGE_WORKER_SECRET||"");
 if(secret.length<32||secret.length>512||! /^[\x21-\x7e]+$/.test(secret))throw Error("worker_secret_required");
 // One invocation only; ambiguous responses must not be automatically retried.
 const response=await transport(origin+"/api/studio/stage-worker",{method:"GET",headers:{Authorization:"Bearer "+secret,Accept:"application/json","x-crelavo-worker":"railway-staging"},redirect:"error",signal:AbortSignal.timeout(125000)});
 if(!response.ok)throw Error("worker_http_"+response.status);
 const reader=response.body?.getReader();if(!reader)throw Error("worker_response_missing");
 let size=0;const chunks=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>16384)throw Error("worker_response_too_large");chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
 const data=JSON.parse(Buffer.concat(chunks).toString("utf8"));
 if(data.ok!==true||!Number.isInteger(data.processed)||data.processed<0||data.processed>1)throw Error("worker_response_unconfirmed");
 return {state:data.reason==="disabled"?"disabled":"checked",processed:data.processed};
}
// One-shot read-only connection test, independent from production queue activation.
async function checkConnection(env,transport=fetch){
 if(env.RAILWAY_ENVIRONMENT_NAME!=="staging"||env.CRELAVO_STAGE_CONNECTION_CHECK!=="1"||env.CRELAVO_STAGE_RAILWAY_WORKER_ENABLED!=="0")throw Error("connection_check_disabled");
 const origin=String(env.CRELAVO_STAGE_WORKER_ORIGIN||""),url=new URL(origin),secret=String(env.CRELAVO_STAGE_WORKER_SECRET||"");
 if(url.origin!==origin||url.protocol!=="https:"||!/^crelavo-[a-z0-9]+-olcaytoo44\.vercel\.app$/.test(url.hostname)||!/^[a-f0-9]{64}$/.test(secret))throw Error("connection_configuration_invalid");
 const targetUrl=origin+"/api/studio/stage-worker?check=connection";
 const share=String(env.CRELAVO_STAGE_CONNECTION_SHARE_TOKEN||"");
 const headers={Accept:"application/json","x-crelavo-worker":"railway-staging"};
 // Vercel scoped share links use _vercel_share and establish a cookie through a redirect.
 // Exchange the token only on this exact preview, without sending the worker secret.
 if(share){
  if(share.length>512||!/^[A-Za-z0-9_-]+$/.test(share))throw Error("connection_share_invalid");
  const entry=new URL(origin+"/");entry.searchParams.set("_vercel_share",share);
  const exchanged=await transport(entry.toString(),{method:"GET",redirect:"manual",signal:AbortSignal.timeout(15000)});
  const cookies=exchanged.headers.getSetCookie?.()??[];
  const authCookies=cookies.map(c=>c.split(";")[0]).filter(c=>/^_vercel_jwt=[A-Za-z0-9._~-]+$/.test(c));
  const location=exchanged.headers.get("location");
  await exchanged.body?.cancel().catch(()=>{});
  if(![301,302,303,307,308].includes(exchanged.status)||!location||new URL(location,origin).origin!==origin||authCookies.length!==1)throw Error("share_exchange_http_"+exchanged.status);
  headers.Cookie=authCookies[0];
 }
 const call=auth=>transport(targetUrl,{method:"GET",headers:{...headers,Authorization:"Bearer "+auth},redirect:"error",signal:AbortSignal.timeout(15000)});
 const denied=await call("invalid-connection-fixture");
 await denied.body?.cancel().catch(()=>{});
 if(denied.status!==401)throw Error("negative_auth_http_"+denied.status);
 const ok=await call(secret);
 if(!ok.ok||!ok.body||!ok.headers.get("content-type")?.startsWith("application/json")){await ok.body?.cancel().catch(()=>{});throw Error("positive_auth_http_"+ok.status);}
 const reader=ok.body.getReader();let size=0;const chunks=[];
 try{for(;;){const x=await reader.read();if(x.done)break;size+=x.value.length;if(size>4096)throw Error("response_limit");chunks.push(x.value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 const data=JSON.parse(Buffer.concat(chunks,size).toString("utf8"));
 if(data.ok!==true||data.state!=="connection_verified"||data.processed!==0||data.paidDispatch!==false||data.creditsChanged!==false)throw Error("connection_result_unconfirmed");
 return {state:"connection_verified",invalidSecretDenied:true,processed:0,paidDispatch:false,creditsChanged:false};
}
async function selfTest(){
 const env={CRELAVO_STAGE_RAILWAY_WORKER_ENABLED:"1",RAILWAY_ENVIRONMENT_NAME:"staging",CRELAVO_STAGE_WORKER_ORIGIN:"https://crelavo-fixture-olcaytoo44.vercel.app",CRELAVO_STAGE_WORKER_SECRET:"x".repeat(32)};
 let calls=0;const transport=async(url,options)=>{calls++;assert.equal(url,env.CRELAVO_STAGE_WORKER_ORIGIN+"/api/studio/stage-worker");assert.equal(options.redirect,"error");assert.equal(options.headers["x-crelavo-worker"],"railway-staging");assert.equal(options.headers.Authorization,"Bearer "+env.CRELAVO_STAGE_WORKER_SECRET);return Response.json({ok:true,processed:0,reason:"disabled"});};
 assert.equal((await tick({},transport)).state,"disabled");assert.equal(calls,0);
 await assert.rejects(()=>tick({...env,RAILWAY_ENVIRONMENT_NAME:"production"},transport));
 await assert.rejects(()=>tick({...env,CRELAVO_STAGE_WORKER_ORIGIN:"https://crelavo.com"},transport));
 assert.equal(calls,0);assert.equal((await tick(env,transport)).state,"disabled");assert.equal(calls,1);
 let failures=0;await assert.rejects(()=>tick(env,async()=>{failures++;return new Response("",{status:503});}));assert.equal(failures,1);
 await assert.rejects(()=>tick(env,async()=>Response.json({ok:true,processed:2})));
 const ce={...env,CRELAVO_STAGE_CONNECTION_CHECK:"1",CRELAVO_STAGE_RAILWAY_WORKER_ENABLED:"0",CRELAVO_STAGE_WORKER_SECRET:"a".repeat(64)};
 let checks=0;const checkSend=async(u,o)=>{checks++;assert(u.endsWith("?check=connection"));assert.equal(o.method,"GET");assert.equal(o.redirect,"error");return o.headers.Authorization==="Bearer "+ce.CRELAVO_STAGE_WORKER_SECRET?Response.json({ok:true,state:"connection_verified",processed:0,paidDispatch:false,creditsChanged:false}):new Response(null,{status:401});};
 assert.equal((await checkConnection(ce,checkSend)).invalidSecretDenied,true);assert.equal(checks,2);
 await assert.rejects(()=>checkConnection({...ce,CRELAVO_STAGE_RAILWAY_WORKER_ENABLED:"1"},checkSend));assert.equal(checks,2);
 await assert.rejects(()=>checkConnection(ce,async()=>new Response(null,{status:403})));
 const se={...ce,CRELAVO_STAGE_CONNECTION_SHARE_TOKEN:"fixture_share_token"};
 let shareCalls=0;
 const shareSend=async(u,o)=>{shareCalls++;if(shareCalls===1){assert.equal(new URL(u).searchParams.get("_vercel_share"),se.CRELAVO_STAGE_CONNECTION_SHARE_TOKEN);assert.equal(o.redirect,"manual");assert.equal(o.headers,undefined);return new Response(null,{status:302,headers:{Location:"/","Set-Cookie":"_vercel_jwt=fixture.jwt; Secure; HttpOnly"}});}assert.equal(o.headers.Cookie,"_vercel_jwt=fixture.jwt");assert(!u.includes("fixture_share_token"));return checkSend(u,o);};
 assert.equal((await checkConnection(se,shareSend)).state,"connection_verified");assert.equal(shareCalls,3);

 console.log("PASS central stage worker: disabled by default, staging only, no retry, strict response");
}
module.exports={tick,checkConnection};
if(require.main===module)(process.argv.includes("--self-test")?selfTest():process.argv.includes("--check-connection")?checkConnection(process.env).then(x=>console.log(JSON.stringify(x))):tick(process.env).then(x=>console.log(JSON.stringify(x)))).catch(e=>{const code=e instanceof Error?e.message:"unknown";console.error("central_stage_worker_unconfirmed",/^(?:connection_(?:check_disabled|configuration_invalid|share_invalid|result_unconfirmed)|negative_auth_http_\d{3}|positive_auth_http_\d{3}|response_limit)$/.test(code)?code:"unconfirmed");process.exitCode=1;});
