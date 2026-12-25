import "server-only";
import {supabaseAdmin} from "@/lib/supabase";
import {createHash} from "node:crypto";
import {renderSpaceImage} from "./space-design-render.server";
export async function preparePaidSpaceImage(userId:string,jobId:string){
 const db=supabaseAdmin();
 const job=await db.from("space_design_jobs").select("action,state").eq("id",jobId).eq("user_id",userId).single();
 const action:unknown=job.data?.action;
 if(job.error||job.data?.state!=="claimed"||(action!=="hd"&&action!=="2k"&&action!=="4k"))throw Error("export_not_claimed");
 const binding=await db.rpc("space_design_export_source",{p_user:userId,p_job:jobId});
 if(binding.error||!binding.data)throw Error("source_unavailable");
 const {sourceJobId,sha,path}=binding.data;
 if(typeof sha!=="string"||!/^[a-f0-9]{64}$/.test(sha)||path!=="space-design/"+userId+"/"+sourceJobId+"/"+sha)throw Error("source_invalid");
 const bucket=await db.storage.getBucket("studio-final-private");
 if(bucket.error||bucket.data?.public!==false)throw Error("private_storage_required");
 const source=await db.storage.from("studio-final-private").download(path);
 if(source.error||!source.data||source.data.size>25000000)throw Error("source_unavailable");
 const bytes=Buffer.from(await source.data.arrayBuffer());
 if(createHash("sha256").update(bytes).digest("hex")!==sha)throw Error("source_integrity");
 const result=await renderSpaceImage(bytes,action);
 const target={hd:1920,"2k":2560,"4k":3840}[action];
 if(Math.max(result.width,result.height)!==target)throw Error("resolution_mismatch");
 return result;
}
// Internal preparation only; no delivery until quality evidence and credit capture succeed.
