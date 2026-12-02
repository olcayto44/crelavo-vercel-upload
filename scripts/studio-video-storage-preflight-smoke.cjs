// Offline storage policy fixture. No credentials, network, bucket mutations or paid calls.
const assert=require("node:assert/strict"),{prepareBuckets,specs,checkEnvironment,origin}=require("./studio-video-storage-preflight.cjs");
const row=s=>({id:s.id,public:false,file_size_limit:s.limit,allowed_mime_types:s.mimes});
function fake(initial){const state=initial.map(x=>({...x})),created=[];return {created,storage:{
 listBuckets:async()=>({data:state,error:null}),
 getBucket:async id=>({data:state.find(x=>x.id===id),error:null}),
 createBucket:async(id,p)=>{created.push(id);state.push({id,public:p.public,file_size_limit:p.fileSizeLimit,allowed_mime_types:p.allowedMimeTypes});return {error:null}}
}}}
(async()=>{
 assert.throws(()=>checkEnvironment({VERCEL_ENV:"production",STUDIO_AGENT_TEST_DATABASE_URL:origin,NEXT_PUBLIC_SUPABASE_URL:origin,STUDIO_AGENT_TEST_SERVICE_KEY:"fixture"}));
 assert.throws(()=>checkEnvironment({STUDIO_AGENT_TEST_DATABASE_URL:origin,NEXT_PUBLIC_SUPABASE_URL:"https://wrong.test",STUDIO_AGENT_TEST_SERVICE_KEY:"fixture"}));
 const absent=fake([]);await assert.rejects(()=>prepareBuckets(absent),/bucket_missing/);assert.equal(absent.created.length,0);
 const bad=fake([{...row(specs[1]),public:true}]);await assert.rejects(()=>prepareBuckets(bad,true),/bucket_configuration_mismatch/);assert.equal(bad.created.length,0);
 const valid=fake([row(specs[0])]);assert.equal((await prepareBuckets(valid,true)).length,2);assert.deepEqual(valid.created,[specs[1].id]);await prepareBuckets(valid,true);assert.equal(valid.created.length,1);
 console.log("PASS: isolated storage preflight: fail closed, explicit creation, existing mismatch untouched, idempotent creation (mock only).");
})().catch(e=>{console.error(e);process.exitCode=1});
