import "server-only";
import {supabaseAdmin} from "@/lib/supabase";
import {createHash} from "node:crypto";
import {renderSpaceCurtain} from "./space-design-transition.server";
import {readSpaceExportOptions} from "./space-design-export-options.server";
export async function preparePaidSpaceTransition(userId:string,jobId:string){
 const request=await readSpaceExportOptions(userId,jobId);
 if(request.action!=="transition")throw Error("invalid_transition_options");
 const direction=request.options.direction;
 const db=supabaseAdmin();
 const job=await db.from("space_design_jobs").select("action,state").eq("id",jobId).eq("user_id",userId).single();
 if(job.error||job.data?.action!=="transition"||job.data?.state!=="claimed")throw Error("transition_not_claimed");
 const [source,original,bucket]=await Promise.all([db.rpc("space_design_export_source",{p_user:userId,p_job:jobId}),db.rpc("space_design_export_original",{p_user:userId,p_job:jobId}),db.storage.getBucket("studio-final-private")]);
 if(source.error||original.error||!source.data||!original.data||bucket.error||bucket.data?.public!==false)throw Error("private_sources_unavailable");
 const s=source.data,o=original.data;
 if(s.path!=="space-design/"+userId+"/"+s.sourceJobId+"/"+s.sha||o.path!=="space-design-input/"+userId+"/"+o.projectId+"/"+o.sha)throw Error("invalid_path");
 async function read(path:string,sha:string){
 if(!/^[a-f0-9]{64}$/.test(sha))throw Error("invalid_sha");
 const f=await db.storage.from("studio-final-private").download(path);
 if(f.error||!f.data||f.data.size>25000000)throw Error("asset_unavailable");
 const bytes=Buffer.from(await f.data.arrayBuffer());
 if(createHash("sha256").update(bytes).digest("hex")!==sha)throw Error("asset_integrity");
 return bytes;
 }
 const [before,after]=await Promise.all([read(o.path,o.sha),read(s.path,s.sha)]);
 return renderSpaceCurtain(before,after,direction);
}
// Direction is loaded from the immutable paid request. Worker must verify video and settle credits before delivery.
