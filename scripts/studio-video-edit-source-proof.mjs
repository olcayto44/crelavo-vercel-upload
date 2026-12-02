// Explicit, isolated source-proof worker. No provider dispatch, wallet mutation or queue polling.
import {createHash} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
const exec=promisify(execFile),maxBytes=50_000_000;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function verifyVideoEditSource(bytes,{ffmpeg="ffmpeg",ffprobe="ffprobe",includeMediaDetails=false,expectedFps,requireAudio=false}={}){
 if(!Buffer.isBuffer(bytes)||bytes.length<32||bytes.length>maxBytes||bytes.toString("ascii",4,8)!=="ftyp")throw Error("INVALID_MP4");
 const dir=await mkdtemp(join(tmpdir(),"crelavo-edit-proof-"));
 try{
  const file=join(dir,"source.mp4");await writeFile(file,bytes,{mode:0o600});
  const {stdout}=await exec(ffprobe,["-v","error","-protocol_whitelist","file,pipe","-f","mov","-show_streams","-show_format","-of","json",file],{timeout:15000,maxBuffer:500000});
  const info=JSON.parse(stdout),video=info.streams?.find(s=>s.codec_type==="video"&&!s.disposition?.attached_pic);
  if(!video)throw Error("VIDEO_STREAM_REQUIRED");
  const width=Number(video.width),height=Number(video.height),duration=Number(video.duration??info.format?.duration);
  const [num,den]=String(video.avg_frame_rate||"0/1").split("/").map(Number),fps=num/den;
  const hasAudio=info.streams.some(s=>s.codec_type==="audio");
  if(expectedFps!==undefined&&(!Number.isFinite(fps)||Math.abs(fps-expectedFps)>.1))throw Error("OUTPUT_FPS_MISMATCH");
  if(requireAudio&&!hasAudio)throw Error("OUTPUT_AUDIO_MISSING");
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||Math.max(width,height)>3840||width*height>8294400||!Number.isFinite(duration)||duration<=0||duration>30)throw Error("SOURCE_GEOMETRY_OR_DURATION_LIMIT");
  const {stdout:progress}=await exec(ffmpeg,["-hide_banner","-nostdin","-v","error","-xerror","-err_detect","explode","-threads","1","-max_pixels","8294400","-protocol_whitelist","file,pipe","-f","mov","-i",file,"-map","0:V:0","-map","0:a?","-progress","pipe:1","-nostats","-f","null","-"],{timeout:90000,maxBuffer:1000000});
  const frames=Array.from(progress.matchAll(/^frame=(\d+)$/gm)).at(-1),last=Array.from(progress.matchAll(/^out_time_us=(\d+)$/gm)).at(-1);
  const decoded=Number(last?.[1])/1000000;
  if(!/^progress=end$/m.test(progress)||Number(frames?.[1]||0)<1||!Number.isFinite(decoded)||Math.abs(decoded-duration)>.5)throw Error("INCOMPLETE_VIDEO_DECODE");
  return {sha256:createHash("sha256").update(bytes).digest("hex"),duration_ms:Math.ceil(Math.max(decoded,duration)*1000),width,height,bytes:bytes.length,mime:"video/mp4",proof_version:1,...(includeMediaDetails?{hasAudio,fps}: {})};
 }finally{await rm(dir,{recursive:true,force:true});}
}
export async function verifyOwnedVideoEditAsset(db,owner,projectId,assetId,options={}){
 if(![owner,projectId,assetId].every(x=>typeof x==="string"&&uuid.test(x)))throw Error("INVALID_SOURCE_SCOPE");
 const project=await db.from("studio_projects").select("id").eq("id",projectId).eq("user_id",owner).in("category",["video_tools","video_clipping"]).maybeSingle();
 if(project.error||!project.data)throw Error("PROJECT_NOT_FOUND");
 const asset=await db.from("studio_assets").select("id,kind,bucket_id,object_path,content_type,byte_size").eq("id",assetId).eq("project_id",projectId).eq("user_id",owner).eq("kind","video").eq("bucket_id","studio-private").maybeSingle();
 const row=asset.data,path=String(row?.object_path||"");
 if(asset.error||!row||row.content_type!=="video/mp4"||!path.startsWith(owner+"/"+projectId+"/")||!Number.isSafeInteger(Number(row.byte_size))||Number(row.byte_size)<1||Number(row.byte_size)>maxBytes)throw Error("ASSET_NOT_VERIFIABLE");
 const bucket=await db.storage.getBucket("studio-private");if(bucket.error||bucket.data?.public!==false)throw Error("PRIVATE_BUCKET_REQUIRED");
 const downloaded=await db.storage.from("studio-private").download(path);
 if(downloaded.error||!downloaded.data||downloaded.data.size!==Number(row.byte_size))throw Error("SOURCE_SIZE_MISMATCH");
 const proof=await verifyVideoEditSource(Buffer.from(await downloaded.data.arrayBuffer()),options);
 const current=await db.from("studio_assets").select("id").eq("id",assetId).eq("user_id",owner).eq("project_id",projectId).eq("object_path",path).eq("byte_size",proof.bytes).maybeSingle();
 if(current.error||!current.data)throw Error("SOURCE_CHANGED");
 return {asset_id:assetId,project_id:projectId,user_id:owner,...proof};
}
async function main(){
 const url=new URL(process.env.SUPABASE_URL||"");
 if(url.href!=="https://bwzxdxqgrgbsvndinmrv.supabase.co/"||process.env.STUDIO_VIDEO_EDIT_ISOLATED_PROOF!=="1"||!process.env.SUPABASE_SERVICE_ROLE_KEY)throw Error("ISOLATED_TEST_REQUIRED");
 const [owner,projectId,assetId]=process.argv.slice(2);
 const {createClient}=await import("@supabase/supabase-js");
 const db=createClient(url.origin,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{autoRefreshToken:false,persistSession:false}});
 const proof=await verifyOwnedVideoEditAsset(db,owner,projectId,assetId,{ffmpeg:process.env.FFMPEG_PATH,ffprobe:process.env.FFPROBE_PATH});
 const saved=await db.from("studio_video_edit_proofs").upsert(proof,{onConflict:"asset_id"}).select("asset_id").single();
 if(saved.error||!saved.data)throw Error("PROOF_WRITE_FAILED");
 console.log(JSON.stringify({ok:true,width:proof.width,height:proof.height,durationMs:proof.duration_ms,bytes:proof.bytes}));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error("Isolated source proof failed: "+(/^[A-Z_]+$/.test(e.message)?e.message:"VERIFICATION_FAILED"));process.exitCode=1;});
