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
async function selfTest(){
 const env={CRELAVO_STAGE_RAILWAY_WORKER_ENABLED:"1",RAILWAY_ENVIRONMENT_NAME:"staging",CRELAVO_STAGE_WORKER_ORIGIN:"https://crelavo-fixture-olcaytoo44.vercel.app",CRELAVO_STAGE_WORKER_SECRET:"x".repeat(32)};
 let calls=0;const transport=async(url,options)=>{calls++;assert.equal(url,env.CRELAVO_STAGE_WORKER_ORIGIN+"/api/studio/stage-worker");assert.equal(options.redirect,"error");assert.equal(options.headers["x-crelavo-worker"],"railway-staging");assert.equal(options.headers.Authorization,"Bearer "+env.CRELAVO_STAGE_WORKER_SECRET);return Response.json({ok:true,processed:0,reason:"disabled"});};
 assert.equal((await tick({},transport)).state,"disabled");assert.equal(calls,0);
 await assert.rejects(()=>tick({...env,RAILWAY_ENVIRONMENT_NAME:"production"},transport));
 await assert.rejects(()=>tick({...env,CRELAVO_STAGE_WORKER_ORIGIN:"https://crelavo.com"},transport));
 assert.equal(calls,0);assert.equal((await tick(env,transport)).state,"disabled");assert.equal(calls,1);
 let failures=0;await assert.rejects(()=>tick(env,async()=>{failures++;return new Response("",{status:503});}));assert.equal(failures,1);
 await assert.rejects(()=>tick(env,async()=>Response.json({ok:true,processed:2})));
 console.log("PASS central stage worker: disabled by default, staging only, no retry, strict response");
}
module.exports={tick};
if(require.main===module)(process.argv.includes("--self-test")?selfTest():tick(process.env).then(x=>console.log(JSON.stringify(x)))).catch(()=>{console.error("central_stage_worker_unconfirmed");process.exitCode=1;});
