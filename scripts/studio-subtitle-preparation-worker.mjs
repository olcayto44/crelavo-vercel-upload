// Isolated preparation only: no paid provider submission or credit mutations.
import {createClient} from "@supabase/supabase-js";
import {randomUUID,createHash} from "node:crypto";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {extractCaptionAudioChunks} from "./studio-video-edit-special-media.mjs";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const checked=(r,label)=>{if(r.error||r.data==null)throw Error(label);return r.data;};
async function main(){
 const env=process.env,owner=env.STUDIO_VIDEO_EDIT_FIXTURE_OWNER_ID,id=env.STUDIO_SUBTITLE_PREPARATION_JOB_ID;
 if(env.VERCEL_ENV==="production"||env.SUPABASE_URL!==origin||env.STUDIO_SUBTITLE_PREP_TEST_ENABLED!=="1"||!uuid.test(owner||"")||!uuid.test(id||"")||!env.SUPABASE_SERVICE_ROLE_KEY)throw Error("ISOLATED_SUBTITLE_PREP_REQUIRED");
 const db=createClient(origin,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const j=checked(await db.from("studio_subtitle_preparation_jobs").select("*").eq("id",id).eq("user_id",owner).eq("state","queued").single(),"JOB_REQUIRED");
 const long=j.duration_ms>30500;
 if(long&&(env.STUDIO_SUBTITLE_LONG_TEST_ENABLED!=="1"||j.duration_ms>600000))throw Error("LONG_SUBTITLE_DISABLED");
 const token=randomUUID();
 if(checked(await db.rpc(long?"studio_subtitle_long_test_claim":"studio_subtitle_test_claim",{p_user:owner,p_id:id,p_token:token}),"CLAIM_FAILED")!==true)throw Error("CLAIM_DENIED");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-subtitle-prep-"));
 try{
  const a=checked(await db.from("studio_assets").select("object_path,byte_size,content_type").eq("id",j.asset_id).eq("project_id",j.project_id).eq("user_id",owner).eq("bucket_id","studio-private").eq("kind","video").single(),"SOURCE_REQUIRED");
  if(!a.object_path.startsWith(owner+"/"+j.project_id+"/")||a.content_type!=="video/mp4"||Number(a.byte_size)<32||Number(a.byte_size)>(long?90000000:50000000))throw Error("SOURCE_LIMIT");
  for(const bucket of ["studio-private","studio-video-edit-audio"]){const info=checked(await db.storage.getBucket(bucket),"BUCKET_REQUIRED");if(info.public!==false)throw Error("PRIVATE_BUCKET_REQUIRED");}
  const source=checked(await db.storage.from("studio-private").download(a.object_path),"SOURCE_DOWNLOAD");
  if(source.size!==Number(a.byte_size))throw Error("SOURCE_SIZE_CHANGED");
  const bytes=Buffer.from(await source.arrayBuffer());
  if(hash(bytes)!==j.source_sha256)throw Error("SOURCE_HASH_CHANGED");
  const file=join(dir,"source.mp4");await writeFile(file,bytes,{mode:0o600});
  let total=0;
  await extractCaptionAudioChunks(file,async c=>{
   const offset=Math.round(c.start*1000),duration=Math.round((c.start+c.duration)*1000)-offset;
   if(offset!==total||duration<=0||offset+duration>j.duration_ms)throw Error("CHUNK_COVERAGE_REVIEW");
   const sha=hash(c.bytes),path=owner+"/"+j.project_id+"/"+id+"/"+c.index+"-"+sha+".wav";
   const uploaded=await db.storage.from("studio-video-edit-audio").upload(path,c.bytes,{contentType:"audio/wav",upsert:false,cacheControl:"0"});
   if(uploaded.error)throw Error("AUDIO_UPLOAD_REVIEW");
   const stored=checked(await db.storage.from("studio-video-edit-audio").download(path),"AUDIO_READBACK");
   if(stored.size!==c.bytes.length||hash(Buffer.from(await stored.arrayBuffer()))!==sha)throw Error("AUDIO_INTEGRITY");
   checked(await db.from("studio_subtitle_preparation_chunks").insert({job_id:id,chunk_index:c.index,offset_ms:offset,duration_ms:duration,sha256:sha,bytes:c.bytes.length,object_path:path}).select("chunk_index").single(),"CHUNK_WRITE");
   total+=duration;
  },{ffmpeg:env.FFMPEG_PATH,ffprobe:env.FFPROBE_PATH,expectedDurationMs:j.duration_ms,...(long?{chunkSeconds:120}:{})});
  if(total!==j.duration_ms||checked(await db.rpc("studio_subtitle_test_mark_prepared",{p_user:owner,p_id:id,p_token:token}),"FINALIZE_FAILED")!==true)throw Error("PREPARATION_REVIEW");
  console.log(JSON.stringify({state:"prepared",durationMs:total}));
 }catch(e){
  await db.from("studio_subtitle_preparation_jobs").update({state:"review_required",updated_at:new Date().toISOString()}).eq("id",id).eq("user_id",owner).eq("claim_token",token).eq("state","preparing");
  throw e;
 }finally{await rm(dir,{recursive:true,force:true});}
}
main().catch(e=>{console.error("Subtitle preparation: "+(/^[A-Z_]+$/.test(e.message)?e.message:"REVIEW_REQUIRED"));process.exitCode=1;});
