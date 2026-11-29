const {createClient}=require("@supabase/supabase-js");
const {randomUUID,createHash}=require("node:crypto");
const {execFileSync}=require("node:child_process");
const {mkdtempSync,readFileSync,rmSync}=require("node:fs");
const {tmpdir}=require("node:os");
const {join}=require("node:path");
async function main(){
 // Only the explicitly enabled, isolated preview branch may provision this bucket.
 if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="feat/crelavo-premium-v3-20261128"||process.env.STUDIO_POYO_TEST_ENABLED!=="true")return;
 const url="https://bwzxdxqgrgbsvndinmrv.supabase.co";
 if(process.env.STUDIO_POYO_TEST_DATABASE_URL!==url||!process.env.STUDIO_AGENT_TEST_SERVICE_KEY)throw Error("isolated storage configuration missing");
 const db=createClient(url,process.env.STUDIO_AGENT_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const name="central-video-private",cap=50_000_000;
 let result=await db.storage.getBucket(name);
 if(result.error){
  const create=await db.storage.createBucket(name,{public:false,fileSizeLimit:cap,allowedMimeTypes:["video/mp4"]});
  if(create.error&&!/already exists/i.test(create.error.message))throw Error("isolated private bucket provisioning failed");
  result=await db.storage.getBucket(name);
 }
 if(result.error||result.data?.public!==false||Number(result.data.file_size_limit)!==cap||result.data.allowed_mime_types?.join(",")!=="video/mp4")throw Error("isolated bucket policy mismatch");
 const dir=mkdtempSync(join(tmpdir(),"poyo-storage-probe-")),path="preflight/"+randomUUID()+".mp4";
 const bucket=db.storage.from(name);let uploaded=false;
 try{
  const ffmpeg=require("ffmpeg-static"),file=join(dir,"test.mp4");
  if(!ffmpeg)throw Error("ffmpeg unavailable");
  execFileSync(ffmpeg,["-v","error","-f","lavfi","-i","color=c=black:s=160x120:d=1","-c:v","libx264","-pix_fmt","yuv420p","-y",file],{timeout:15000});
  const bytes=readFileSync(file);
  const put=await bucket.upload(path,bytes,{contentType:"video/mp4",upsert:false,cacheControl:"0"});
  if(put.error)throw Error("isolated fixture upload failed");uploaded=true;
  const get=await bucket.download(path);
  if(get.error||!get.data)throw Error("isolated fixture read failed");
  const hash=b=>createHash("sha256").update(b).digest("hex");
  if(hash(Buffer.from(await get.data.arrayBuffer()))!==hash(bytes))throw Error("isolated fixture hash mismatch");
  const signed=await bucket.createSignedUrl(path,60);
  if(signed.error||!signed.data?.signedUrl)throw Error("isolated signed delivery failed");
 }finally{
  rmSync(dir,{recursive:true,force:true});
  if(uploaded){const removed=await bucket.remove([path]);if(removed.error)throw Error("isolated fixture cleanup failed");}
 }
 console.log("PASS: isolated private 50 MB MP4 bucket, real fixture upload/read/hash/sign/delete; no provider call");
}
main().catch(e=>{console.error("PoYo storage preflight failed:",e instanceof Error?e.message:"unknown");process.exitCode=1});
