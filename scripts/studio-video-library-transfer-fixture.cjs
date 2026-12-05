// Isolated synthetic library resolver and physical transfer test. No reservation, wallet or paid provider.
const assert=require("node:assert/strict"),{randomUUID,createHash}=require("node:crypto"),{execFileSync}=require("node:child_process"),{mkdtempSync,readFileSync,rmSync}=require("node:fs"),{tmpdir}=require("node:os"),{join}=require("node:path");
const {createClient}=require("@supabase/supabase-js"),{prepareBuckets,origin}=require("./studio-video-storage-preflight.cjs");
const e=process.env,owner=e.MODEL_MEDIA_PILOT_USER_ID,hash=b=>createHash("sha256").update(b).digest("hex"),uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
(async()=>{
 assert(e.VERCEL_ENV!=="production"&&e.MODEL_MEDIA_TEST_DATABASE_URL===origin&&e.MODEL_MEDIA_TEST_DATABASE_ORIGIN===origin&&e.STUDIO_REUSE_REHEARSAL_LIBRARY_TRANSFER==="1");
 assert(uuid.test(owner||"")&&e.MODEL_MEDIA_TEST_SERVICE_KEY&&/^[a-f0-9]{40}$/.test(e.RAILWAY_GIT_COMMIT_SHA||""));
 const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const checked=(r,l)=>{if(r.error)throw Error(l);return r.data;};
 assert.equal(checked(await db.from("profiles").select("id").eq("id",owner).single(),"PROFILE").id,owner);
 await prepareBuckets(db,false);
 const original=db.storage.from("model-original-quarantine"),target=db.storage.from("studio-video-reference-test-private");
 assert.equal(checked(await db.storage.getBucket("model-original-quarantine"),"BUCKET").public,false);
 const dir=mkdtempSync(join(tmpdir(),"crelavo-library-transfer-")),run=randomUUID(),plan=hash(Buffer.from(run)),records=[];
 const gen=args=>execFileSync("ffmpeg",["-hide_banner","-loglevel","error","-y",...args],{timeout:60000});
 const label="Synthetic library transfer fixture "+run;
 async function resolve(x,user=owner,version=1){return checked(await db.rpc("studio_video_resolve_reference",{p_user:user,p_item:x.item,p_version:version,p_media:x.media}),"RESOLVER");}
 async function verify(store,key,x){const data=checked(await store.download(key),"READBACK");assert.equal(data.size,x.bytes);assert.equal(hash(Buffer.from(await data.arrayBuffer())),x.sha);return Buffer.from(await data.arrayBuffer());}
 try{
  const png=join(dir,"ref.png"),wav=join(dir,"ref.wav"),mp4=join(dir,"ref.mp4");
  gen(["-f","lavfi","-i","color=c=blue:s=320x240","-frames:v","1","-threads","1",png]);
  gen(["-f","lavfi","-i","sine=frequency=440:sample_rate=16000:duration=2","-c:a","pcm_s16le",wav]);
  gen(["-f","lavfi","-i","color=c=blue:s=320x240:r=30:d=4","-c:v","libx264","-threads","1","-pix_fmt","yuv420p",mp4]);
  for(const [role,kind,file,mime,ext,duration] of [["character","image",png,"image/png","png",null],["object","image",png,"image/png","png",null],["environment","image",png,"image/png","png",null],["voice","audio",wav,"audio/wav","wav",2000],["character","video",mp4,"video/mp4","mp4",4000]]){
   const data=readFileSync(file),media=randomUUID(),item=randomUUID(),sha=hash(data),key=owner+"/"+media+"/original",copy=owner+"/"+run+"/"+plan+"/"+media+"/"+sha+"."+ext;
   const x={item,media,role,kind,mime,bytes:data.length,sha,key,copy,duration};records.push(x);
   checked(await original.upload(key,data,{contentType:mime,upsert:false,cacheControl:"0"}),"SOURCE_UPLOAD");
   checked(await db.from("model_media_assets").insert({id:media,user_id:owner,model_id:"magi-2",kind,mime,bytes:data.length,object_key:key,state:"verified",sha256:sha,duration_ms:duration}),"MEDIA");
   checked(await db.from("studio_library_items").insert({id:item,user_id:owner,kind:role,name:label}),"ITEM");
   checked(await db.from("studio_library_versions").insert({item_id:item,user_id:owner,version:1,snapshot:{syntheticFixture:run}}),"VERSION");
   checked(await db.from("studio_library_media_links").insert({item_id:item,user_id:owner,version:1,media_id:media,ordinal:0}),"LINK");
   assert.equal((await resolve(x)).length,0);
   // Generated color and tone only, no real face or voice identity.
   checked(await db.from("studio_library_permissions").insert({media_id:media,user_id:owner,identity_kind:"original_or_licensed",status:"verified",face_allowed:role==="character",voice_allowed:role==="voice"||kind==="video",reviewed_at:new Date().toISOString(),reviewer:"synthetic-fixture",review_note:"Synthetic color or tone generated solely for isolated acceptance."}),"PERMISSION");
   const rows=await resolve(x);assert.equal(rows.length,1);const row=rows[0];
   assert.equal(row.item_id,item);assert.equal(row.version,1);assert.equal(row.role,role);assert.equal(row.media_id,media);assert.equal(row.kind,kind);assert.equal(row.mime,mime);assert.equal(Number(row.bytes),data.length);assert.equal(row.sha256,sha);assert.equal(row.object_key,key);assert.equal(row.duration_ms,duration);
   assert.equal((await resolve(x,randomUUID())).length,0);assert.equal((await resolve(x,owner,2)).length,0);
   const source=await verify(original,key,x);
   checked(await target.upload(copy,source,{contentType:mime,upsert:false,cacheControl:"0"}),"COPY");await verify(target,copy,x);
   assert.equal((await resolve(x)).length,1);
   const signed=checked(await target.createSignedUrl(copy,60),"SIGN"),url=new URL(signed.signedUrl);
   assert.equal(url.origin,origin);assert.equal(url.pathname,"/storage/v1/object/sign/studio-video-reference-test-private/"+copy);assert(url.searchParams.get("token"));assert.equal([...url.searchParams.keys()].join(","),"token");
   const response=await fetch(url,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});assert(response.ok);assert.equal(response.headers.get("content-type")?.split(";")[0],mime);assert.equal(hash(Buffer.from(await response.arrayBuffer())),sha);
   checked(await db.from("studio_library_permissions").update({status:"revoked"}).eq("media_id",media).eq("user_id",owner),"REVOKE");assert.equal((await resolve(x)).length,0);
  }
 }finally{
  try{for(const x of records){
   for(const [store,key] of [[target,x.copy],[original,x.key]]){checked(await store.remove([key]),"STORAGE_CLEANUP");const i=key.lastIndexOf("/"),name=key.slice(i+1);const list=checked(await store.list(key.slice(0,i),{limit:10,search:name}),"LIST");assert(!list.some(v=>v.name===name));}
   checked(await db.from("studio_library_media_links").delete().eq("item_id",x.item).eq("user_id",owner).eq("media_id",x.media),"LINK_CLEANUP");
   checked(await db.from("studio_library_versions").delete().eq("item_id",x.item).eq("user_id",owner).eq("version",1),"VERSION_CLEANUP");
   checked(await db.from("studio_library_permissions").delete().eq("media_id",x.media).eq("user_id",owner),"PERMISSION_CLEANUP");
   checked(await db.from("studio_library_items").delete().eq("id",x.item).eq("user_id",owner).eq("name",label),"ITEM_CLEANUP");
   checked(await db.from("model_media_assets").delete().eq("id",x.media).eq("user_id",owner).eq("object_key",x.key),"MEDIA_CLEANUP");
   assert.equal(checked(await db.from("studio_library_items").select("id").eq("id",x.item),"ITEM_EMPTY").length,0);
   assert.equal(checked(await db.from("model_media_assets").select("id").eq("id",x.media),"MEDIA_EMPTY").length,0);
  }}finally{rmSync(dir,{recursive:true,force:true});}
 }
 assert.equal(records.length,5);
 console.log(JSON.stringify({suite:"isolated-library-reference-transfer-v1",revision:e.RAILWAY_GIT_COMMIT_SHA,roles:4,media:5,wrongOwnerDenied:true,staleVersionDenied:true,unapprovedDenied:true,revokedDenied:true,physicalReadback:true,cleanup:true,paidDispatch:false}));
})().catch(()=>{console.error("library transfer fixture unconfirmed; inspect isolated storage and fixture rows");process.exitCode=1});
