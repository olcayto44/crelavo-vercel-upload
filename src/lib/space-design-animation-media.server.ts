import "server-only";
import {createHash} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
export async function readSpaceAnimationFrames(userId:string,jobId:string){
 const db=supabaseAdmin();
 const job=await db.from("space_design_jobs").select("action,state").eq("id",jobId).eq("user_id",userId).single();
 if(job.error||job.data?.action!=="animation"||job.data.state!=="claimed")throw Error("animation_scope_denied");
 const [source,original,bucket]=await Promise.all([
 db.rpc("space_design_export_source",{p_user:userId,p_job:jobId}),
 db.rpc("space_design_export_original",{p_user:userId,p_job:jobId}),
 db.storage.getBucket("studio-final-private")]);
 if(source.error||original.error||bucket.error||bucket.data?.public!==false||!source.data||!original.data)throw Error("private_frames_unavailable");
 const s=source.data,o=original.data;
 if(s.path!=="space-design/"+userId+"/"+s.sourceJobId+"/"+s.sha||o.path!=="space-design-input/"+userId+"/"+o.projectId+"/"+o.sha)throw Error("frame_path_mismatch");
 async function read(path:string,sha:string){
 if(!/^[a-f0-9]{64}$/.test(sha))throw Error("invalid_frame_hash");
 const f=await db.storage.from("studio-final-private").download(path);
 if(f.error||!f.data||f.data.size<1||f.data.size>25000000)throw Error("invalid_frame_size");
 const bytes=Buffer.from(await f.data.arrayBuffer());
 if(createHash("sha256").update(bytes).digest("hex")!==sha)throw Error("frame_integrity_failed");
 return {bytes,sha};
 }
 const [first,last]=await Promise.all([read(o.path,o.sha),read(s.path,s.sha)]);
 return {first,last};
}
// Provider-facing staging must use short-lived, hash-bound URLs and a verified media origin.
// No public bucket, persistent public URL, or provider dispatch is created by this reader.
