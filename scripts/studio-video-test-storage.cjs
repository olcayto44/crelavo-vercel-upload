// Isolated Studio storage helpers. No client-controlled paths; no public objects.
const {createHash}=require("node:crypto"),{load}=require("./studio-agent-test-loader.cjs");
const bucket="studio-video-test-private",max=50*1024*1024;
async function requireBucket(db){
 const r=await db.storage.getBucket(bucket),b=r.data;
 if(r.error||!b||b.public!==false||Number(b.file_size_limit)!==max||!Array.isArray(b.allowed_mime_types)||b.allowed_mime_types.length!==1||b.allowed_mime_types[0]!=="video/mp4")throw Error("studio_video_bucket_unverified");
 return db.storage.from(bucket);
}
async function readback(store,path,sha,size){
 const stored=await store.download(path);
 if(stored.error||!stored.data||stored.data.size!==size||size<32||size>max||stored.data.type.split(";")[0].trim()!=="video/mp4")throw Error("studio_video_readback_unverified");
 if(createHash("sha256").update(Buffer.from(await stored.data.arrayBuffer())).digest("hex")!==sha)throw Error("studio_video_hash_mismatch");
}
async function persist(db,r,task,bytes,ffmpeg){
 const store=await requireBucket(db);
 if(!Buffer.isBuffer(bytes)||bytes.length>max)throw Error("studio_video_size");
 const {verifyBusinessVideoQuality}=load("src/lib/business-video-quality.ts");
 const proof=await verifyBusinessVideoQuality(bytes,ffmpeg,{owner:r.user_id,jobId:r.id,duration:r.duration,aspect:r.aspect},4);
 await store.upload(proof.object,new Uint8Array(bytes),{contentType:"video/mp4",upsert:false,cacheControl:"0"});
 await readback(store,proof.object,proof.sha256,proof.byteLength);
 const saved=await db.rpc("studio_video_test_record",{p_user:r.user_id,p_id:r.id,p_task:task,p_sha:proof.sha256,p_bytes:proof.byteLength,p_width:proof.width,p_height:proof.height,p_video:proof.videoSeconds,p_audio:proof.audioSeconds});
 if(saved.error||saved.data!==proof.object)throw Error("studio_video_manifest_unconfirmed");
 return {artifactRecorded:true};
}
module.exports={bucket,requireBucket,readback,persist};
