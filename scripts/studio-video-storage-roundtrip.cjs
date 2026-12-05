// Isolated storage acceptance: no customer data, provider calls, payments or wallet writes.
const assert=require("node:assert/strict"),{randomUUID,createHash}=require("node:crypto"),{execFileSync}=require("node:child_process"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const {createClient}=require("@supabase/supabase-js"),ffmpeg=require("ffmpeg-static"),{requireBucket,readback,bucket}=require("./studio-video-test-storage.cjs");
const {load}=require("./studio-agent-test-loader.cjs");
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",env=process.env;
(async()=>{
 if(env.VERCEL_ENV==="production"||env.STUDIO_AGENT_TEST_DATABASE_URL!==origin||env.NEXT_PUBLIC_SUPABASE_URL!==origin||!env.STUDIO_AGENT_TEST_SERVICE_KEY?.trim()||!env.STUDIO_VIDEO_TEST_ANON_KEY?.trim()||!ffmpeg||!fs.existsSync(ffmpeg)||!process.argv.includes("--confirm-test-roundtrip"))throw Error("isolated_storage_test_not_approved");
 const db=createClient(origin,env.STUDIO_AGENT_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}}),anon=createClient(origin,env.STUDIO_VIDEO_TEST_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const existing=await db.storage.getBucket(bucket);
 if(existing.error||!existing.data){
  if(!process.argv.includes("--create-test-bucket"))throw Error("test_bucket_missing_or_unavailable");
  const created=await db.storage.createBucket(bucket,{public:false,fileSizeLimit:50*1024*1024,allowedMimeTypes:["video/mp4"]});
  if(created.error)throw Error("test_bucket_creation_unconfirmed");
 }
 const store=await requireBucket(db),dir=fs.mkdtempSync(path.join(os.tmpdir(),"studio-video-storage-fixture-"));
 let key;
 try{
  const file=path.join(dir,"fixture.mp4");
  execFileSync(ffmpeg,["-hide_banner","-loglevel","error","-f","lavfi","-i","color=c=blue:s=1920x1080:r=2:d=4","-f","lavfi","-i","sine=frequency=440:sample_rate=44100:duration=4","-c:v","libx264","-threads","1","-pix_fmt","yuv420p","-preset","ultrafast","-c:a","aac","-y",file],{timeout:30000});
  const bytes=fs.readFileSync(file),sha=createHash("sha256").update(bytes).digest("hex");
  const {verifyBusinessVideoQuality}=load("src/lib/business-video-quality.ts");
  const proof=await verifyBusinessVideoQuality(bytes,ffmpeg,{owner:randomUUID(),jobId:randomUUID(),duration:4,aspect:"16:9"},4);
  assert.equal(proof.sha256,sha);key="acceptance-fixtures/"+randomUUID()+"/"+sha+".mp4";
  const upload=await store.upload(key,bytes,{contentType:"video/mp4",upsert:false,cacheControl:"0"});if(upload.error)throw Error("fixture_upload_unconfirmed");
  await readback(store,key,sha,bytes.length);
  const direct=await anon.storage.from(bucket).download(key),signedByAnon=await anon.storage.from(bucket).createSignedUrl(key,60);
  if(!direct.error||direct.data||!signedByAnon.error||signedByAnon.data)throw Error("anonymous_storage_access_not_denied");
  for(const mode of ["preview","download"]){
   const signed=await store.createSignedUrl(key,60,{download:mode==="download"});
   if(signed.error||!signed.data?.signedUrl)throw Error("signed_fixture_unconfirmed");
   const u=new URL(signed.data.signedUrl);
   if(u.origin!==origin||u.pathname!=="/storage/v1/object/sign/"+bucket+"/"+key||!u.searchParams.get("token")||mode==="preview"&&u.searchParams.has("download"))throw Error("signed_fixture_url_invalid");
   const response=await fetch(u,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
   if(!response.ok||response.headers.get("content-type")?.split(";")[0]!=="video/mp4"||Number(response.headers.get("content-length"))!==bytes.length)throw Error("signed_fixture_response_invalid");
   const actual=Buffer.from(await response.arrayBuffer());assert.equal(actual.length,bytes.length);assert.equal(createHash("sha256").update(actual).digest("hex"),sha);
  }
  console.log("PASS: isolated four-second MP4 quality, storage readback, anonymous denial, preview/download signed bytes.");
 }finally{
  fs.rmSync(dir,{recursive:true,force:true});
  if(key){const removed=await store.remove([key]);if(removed.error)throw Error("fixture_cleanup_unconfirmed");const check=await store.download(key);if(!check.error||check.data)throw Error("fixture_removal_unconfirmed")}
 }
})().catch(()=>{console.error("studio-video-storage-roundtrip: unconfirmed; inspect test storage, do not enable paid generation");process.exitCode=1});
