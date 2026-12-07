const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {videoEditWorkerOrigin}=load("src/lib/studio-video-edit-worker-config.ts");
const prod="https://yahegfagwxvixjnybkaw.supabase.co",test="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const env={SUPABASE_URL:prod,RAILWAY_ENVIRONMENT_NAME:"staging",RAILWAY_PROJECT_ID:"e7b2949f-86f6-4edf-a929-1112959885c9",RAILWAY_ENVIRONMENT_ID:"7cca3e9d-4f1a-43e2-a005-0d09c5dfed30",RAILWAY_SERVICE_ID:"6311785c-b34b-487a-a7df-c02d1c31ba5c",RAILWAY_SERVICE_NAME:"upscale-worker",CRELAVO_UPSCALE_PINNED_RUNTIME_RELEASE:"1",CRELAVO_UPSCALE_WORKER_RELEASE:"1",CRELAVO_UPSCALE_PROVIDER_ENABLED:"1",CRELAVO_UPSCALE_BILLING_ENABLED:"1"};
assert.equal(videoEditWorkerOrigin(env,"provider"),prod);assert.equal(videoEditWorkerOrigin(env,"billing"),prod);
for(const x of [{...env,CRELAVO_UPSCALE_WORKER_RELEASE:"0"},{...env,RAILWAY_SERVICE_ID:"wrong"},{...env,RAILWAY_ENVIRONMENT_ID:"wrong"},{...env,RAILWAY_PROJECT_ID:"wrong"},{...env,CRELAVO_UPSCALE_PINNED_RUNTIME_RELEASE:"0"},{...env,CRELAVO_UPSCALE_PROVIDER_ENABLED:"0"},{...env,SUPABASE_URL:"https://example.com"}])assert.throws(()=>videoEditWorkerOrigin(x,"provider"));
assert.throws(()=>videoEditWorkerOrigin({...env,CRELAVO_UPSCALE_BILLING_ENABLED:"0"},"billing"));
assert.equal(videoEditWorkerOrigin({SUPABASE_URL:test,STUDIO_VIDEO_EDIT_PROVIDER_TEST_ENABLED:"1"},"provider"),test);
assert.throws(()=>videoEditWorkerOrigin({SUPABASE_URL:test,STUDIO_VIDEO_EDIT_PROVIDER_TEST_ENABLED:"1",VERCEL_ENV:"production"},"provider"));
const fs=require("node:fs"),worker=fs.readFileSync("scripts/studio-upscale-live-worker.mjs","utf8");
for(const key of ["RELEASE_HASH_MISMATCH","studio_video_edit_live_claim","studio_video_edit_live_finish","UPSCALE_BILLING_PENDING","PRIVATE_BUCKET_REQUIRED","BUDGET_REVIEW"])assert(worker.includes(key));
assert(!worker.includes('.from("studio_video_edit_releases").insert'));
assert(!worker.includes('.from("credit_balances")'));
console.log("PASS explicit production gate, provider and billing isolation, release binding, settlement boundaries");

assert(worker.indexOf("if(!a){")<worker.indexOf('rpc("studio_video_edit_live_cancel"'));assert(worker.includes("UPSCALE_EXPIRED_HOLD"));assert(worker.indexOf('rpc("studio_video_edit_live_cancel"')<worker.indexOf("stageVideoEditSource(db,owner,id,opts)"));console.log("PASS expired unclaimed reservation release boundary");

const runtime=fs.readFileSync("scripts/studio-upscale-worker-readiness.mjs","utf8");assert(runtime.includes('paidFlags.every'));assert(runtime.includes('upscaleProductionWorkerScope(e)'));assert(runtime.includes('["scripts/studio-upscale-live-worker.mjs"]'));assert(runtime.includes('runUpscaleSourceQueue(db)'));console.log("PASS pinned runtime lane and closed-by-default cron dispatch");
