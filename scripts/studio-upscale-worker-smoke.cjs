const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {videoEditWorkerOrigin}=load("src/lib/studio-video-edit-worker-config.ts");
const prod="https://yahegfagwxvixjnybkaw.supabase.co",test="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const env={SUPABASE_URL:prod,RAILWAY_ENVIRONMENT_NAME:"production",CRELAVO_UPSCALE_WORKER_RELEASE:"1",CRELAVO_UPSCALE_PROVIDER_ENABLED:"1",CRELAVO_UPSCALE_BILLING_ENABLED:"1"};
assert.equal(videoEditWorkerOrigin(env,"provider"),prod);assert.equal(videoEditWorkerOrigin(env,"billing"),prod);
for(const x of [{...env,CRELAVO_UPSCALE_WORKER_RELEASE:"0"},{...env,RAILWAY_ENVIRONMENT_NAME:"staging"},{...env,CRELAVO_UPSCALE_PROVIDER_ENABLED:"0"},{...env,SUPABASE_URL:"https://example.com"}])assert.throws(()=>videoEditWorkerOrigin(x,"provider"));
assert.throws(()=>videoEditWorkerOrigin({...env,CRELAVO_UPSCALE_BILLING_ENABLED:"0"},"billing"));
assert.equal(videoEditWorkerOrigin({SUPABASE_URL:test,STUDIO_VIDEO_EDIT_PROVIDER_TEST_ENABLED:"1"},"provider"),test);
assert.throws(()=>videoEditWorkerOrigin({SUPABASE_URL:test,STUDIO_VIDEO_EDIT_PROVIDER_TEST_ENABLED:"1",VERCEL_ENV:"production"},"provider"));
const fs=require("node:fs"),worker=fs.readFileSync("scripts/studio-upscale-live-worker.mjs","utf8");
for(const key of ["RELEASE_HASH_MISMATCH","studio_video_edit_live_claim","studio_video_edit_live_finish","UPSCALE_BILLING_PENDING","PRIVATE_BUCKET_REQUIRED","BUDGET_REVIEW"])assert(worker.includes(key));
assert(!worker.includes('.from("studio_video_edit_releases").insert'));
assert(!worker.includes('.from("credit_balances")'));
console.log("PASS explicit production gate, provider and billing isolation, release binding, settlement boundaries");

assert(worker.indexOf("if(!a){")<worker.indexOf('rpc("studio_video_edit_live_cancel"'));assert(worker.includes("UPSCALE_EXPIRED_HOLD"));assert(worker.indexOf('rpc("studio_video_edit_live_cancel"')<worker.indexOf("stageVideoEditSource(db,owner,id,opts)"));console.log("PASS expired unclaimed reservation release boundary");
