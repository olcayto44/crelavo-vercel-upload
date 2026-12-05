// Test-only storage preflight for both video output and temporary provider references.
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const specs=[
 {id:"studio-video-test-private",limit:50*1024*1024,mimes:["video/mp4"]},
 {id:"studio-video-reference-test-private",limit:50000000,mimes:["image/jpeg","image/png","image/webp","video/mp4","video/quicktime","audio/mpeg","audio/wav"]}
];
function verifySpec(bucket,s){
 if(!bucket||bucket.id!==s.id||bucket.public!==false||Number(bucket.file_size_limit)!==s.limit||!Array.isArray(bucket.allowed_mime_types)||JSON.stringify([...bucket.allowed_mime_types].sort())!==JSON.stringify([...s.mimes].sort()))throw Error("bucket_configuration_mismatch:"+s.id);
}
async function prepareBuckets(db,createMissing=false){
 const result=await db.storage.listBuckets();if(result.error||!Array.isArray(result.data))throw Error("bucket_inventory_unverified");
 for(const s of specs){const existing=result.data.find(x=>x.id===s.id);if(existing)verifySpec(existing,s);else if(!createMissing)throw Error("bucket_missing:"+s.id)}
 for(const s of specs){
  if(!result.data.some(x=>x.id===s.id)){
   const made=await db.storage.createBucket(s.id,{public:false,fileSizeLimit:s.limit,allowedMimeTypes:s.mimes});
   if(made.error)throw Error("bucket_creation_unconfirmed:"+s.id);
  }
  const check=await db.storage.getBucket(s.id);if(check.error)throw Error("bucket_read_unconfirmed:"+s.id);verifySpec(check.data,s);
 }
 return specs.map(s=>({id:s.id,private:true,verified:true}));
}
function checkEnvironment(env){
 if(env.VERCEL_ENV==="production"||env.STUDIO_AGENT_TEST_DATABASE_URL!==origin||env.NEXT_PUBLIC_SUPABASE_URL!==origin||!env.STUDIO_AGENT_TEST_SERVICE_KEY?.trim())throw Error("isolated_storage_environment_required");
}
module.exports={origin,specs,verifySpec,prepareBuckets,checkEnvironment};
if(require.main===module)(async()=>{
 checkEnvironment(process.env);
 const {createClient}=require("@supabase/supabase-js");
 const db=createClient(origin,process.env.STUDIO_AGENT_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 console.log(JSON.stringify(await prepareBuckets(db,process.argv.includes("--create-test-buckets"))));
})().catch(e=>{console.error("studio-video-storage-preflight:",String(e.message).split(":")[0]);process.exitCode=1});
