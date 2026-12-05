"use strict";
const assert=require("node:assert/strict");
const {probe}=require("./studio-image-worker-provider-preflight.cjs");
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const env={STUDIO_IMAGE_WORKER_READ_PREFLIGHT:"1",RAILWAY_ENVIRONMENT_NAME:"staging",MODEL_MEDIA_TEST_DATABASE_URL:origin,MODEL_MEDIA_TEST_DATABASE_ORIGIN:origin,STUDIO_EDIT_TEST_PROVIDER_KEY:"fixture"};
async function main(){
 let calls=0;
 const request=async(url,opts)=>{calls++;assert.equal(url,"https://api.stability.ai/v1/user/balance");assert.equal(opts.method,"GET");assert.equal(opts.redirect,"error");assert.equal(opts.headers.Authorization,"Bearer fixture");return Response.json({credits:5});};
 for(const e of [{...env,VERCEL_ENV:"production"},{...env,RAILWAY_ENVIRONMENT_NAME:"production"},{...env,STUDIO_IMAGE_WORKER_READ_PREFLIGHT:"0"},{...env,MODEL_MEDIA_TEST_DATABASE_URL:"https://example.com"}])assert.equal((await probe(e,request)).state,"disabled");
 assert.equal((await probe({...env,STUDIO_EDIT_TEST_PROVIDER_KEY:""},request)).state,"key_missing");
 assert.equal((await probe({...env,STUDIO_EDIT_TEST_PROVIDER_KEY:"bad key"},request)).state,"key_invalid");
 assert.equal(calls,0);
 const result=await probe(env,request);assert.deepEqual(result,{state:"balance_read",sufficientForOneEdit:true,actualCostVerified:false,dispatchEnabled:false});assert.equal(calls,1);
 assert.equal((await probe(env,async()=>Response.json({credits:4}))).sufficientForOneEdit,false);
 assert.equal((await probe(env,async()=>Response.json({credits:"5"}))).state,"balance_unconfirmed");
 assert.equal((await probe(env,async()=>new Response("x".repeat(17000)))).state,"balance_unconfirmed");
 assert.equal((await probe(env,async()=>new Response("",{status:401}))).state,"http_401");
 assert.equal((await probe(env,async()=>{throw Error("network");})).state,"balance_unconfirmed");
 console.log("PASS isolated read-only image provider preflight");
}
main().catch(e=>{console.error(e);process.exitCode=1;});
