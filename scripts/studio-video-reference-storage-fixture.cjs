// Test-only storage acceptance, independent of wallet/reservation/provider APIs.
const assert=require("node:assert/strict"),{randomUUID,createHash}=require("node:crypto"),{execFileSync}=require("node:child_process"),{mkdtempSync,readFileSync,rmSync}=require("node:fs"),{tmpdir}=require("node:os"),{join}=require("node:path");
const {createClient}=require("@supabase/supabase-js"),{prepareBuckets,origin}=require("./studio-video-storage-preflight.cjs");
const e=process.env,owner=e.MODEL_MEDIA_PILOT_USER_ID,sha=b=>createHash("sha256").update(b).digest("hex");
(async()=>{
 assert(e.VERCEL_ENV!=="production"&&e.MODEL_MEDIA_TEST_DATABASE_URL===origin&&e.MODEL_MEDIA_TEST_DATABASE_ORIGIN===origin&&e.STUDIO_REUSE_REHEARSAL_REFERENCE_STORAGE==="1");
 assert(/^[0-9a-f-]{36}$/i.test(owner||"")&&e.MODEL_MEDIA_TEST_SERVICE_KEY&&/^[a-f0-9]{40}$/.test(e.RAILWAY_GIT_COMMIT_SHA||""));
 const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const checked=(r,l)=>{if(r.error)throw Error(l);return r.data;};
 assert.equal(checked(await db.from("profiles").select("id").eq("id",owner).single(),"PROFILE").id,owner);
 // Explicit fixture flag permits creating only the two absent, private test buckets.
 await prepareBuckets(db,true);
 const dir=mkdtempSync(join(tmpdir(),"crelavo-reference-storage-")),reservation=randomUUID(),plan=sha(Buffer.from(reservation)),copied=[];
 const bucket="studio-video-reference-test-private",store=db.storage.from(bucket),out=db.storage.from("studio-video-test-private");
 const gen=args=>execFileSync("ffmpeg",["-hide_banner","-loglevel","error","-y",...args],{timeout:60000});
 try{
  const png=join(dir,"ref.png"),wav=join(dir,"ref.wav"),mp4=join(dir,"ref.mp4");
  gen(["-f","lavfi","-i","color=c=blue:s=320x240","-frames:v","1","-threads","1",png]);
  gen(["-f","lavfi","-i","sine=frequency=440:sample_rate=16000:duration=2","-c:a","pcm_s16le",wav]);
  gen(["-f","lavfi","-i","color=c=blue:s=320x240:r=30:d=4","-c:v","libx264","-threads","1","-pix_fmt","yuv420p",mp4]);
  const cases=[["character",png,"image/png","png"],["object",png,"image/png","png"],["environment",png,"image/png","png"],["voice",wav,"audio/wav","wav"],["character_video",mp4,"video/mp4","mp4"],["output",mp4,"video/mp4","mp4"]];
  for(const [role,file,mime,ext] of cases){
   const bytes=readFileSync(file),digest=sha(bytes),media=randomUUID(),target=role==="output"?out:store,id=role==="output"?"studio-video-test-private":bucket;
   const key=owner+"/"+reservation+"/"+plan+"/"+media+"/"+digest+"."+ext;
   copied.push({target,key});
   checked(await target.upload(key,bytes,{contentType:mime,upsert:false,cacheControl:"0"}),"UPLOAD");
   const original=checked(await target.download(key),"READBACK");assert.equal(original.size,bytes.length);assert.equal(sha(Buffer.from(await original.arrayBuffer())),digest);
   const unsigned=await fetch(origin+"/storage/v1/object/public/"+id+"/"+key,{redirect:"error",signal:AbortSignal.timeout(15000)});assert(!unsigned.ok,"Public object must be denied");
   const signed=checked(await target.createSignedUrl(key,60),"SIGN"),url=new URL(signed.signedUrl);
   assert.equal(url.origin,origin);assert.equal(url.pathname,"/storage/v1/object/sign/"+id+"/"+key);assert(url.searchParams.get("token"));assert.equal([...url.searchParams.keys()].join(","),"token");
   const response=await fetch(url,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
   assert(response.ok);assert.equal(response.headers.get("content-type")?.split(";")[0],mime);
   const received=Buffer.from(await response.arrayBuffer());assert.equal(received.length,bytes.length);assert.equal(sha(received),digest);
  }
 }finally{
  try{for(const {target,key} of copied){checked(await target.remove([key]),"CLEANUP");const i=key.lastIndexOf("/"),name=key.slice(i+1);const list=checked(await target.list(key.slice(0,i),{limit:10,search:name}),"CLEANUP_CHECK");assert(!list.some(x=>x.name===name));}}finally{rmSync(dir,{recursive:true,force:true});}
 }
 console.log(JSON.stringify({suite:"isolated-reference-storage-v1",revision:e.RAILWAY_GIT_COMMIT_SHA,cases:6,privateReadback:true,signedReadback:true,unsignedPublicDenied:true,cleanup:true,paidDispatch:false}));
})().catch(()=>{console.error("reference storage fixture unconfirmed; inspect test-only inventory");process.exitCode=1});
