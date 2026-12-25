import "server-only";
import {supabaseAdmin} from "@/lib/supabase";
import {createHash} from "node:crypto";
import {renderSpacePresentation} from "./space-design-presentation.server";
import type {SpacePresentationMetadata} from "./space-design-delivery";
export async function preparePaidSpacePresentation(userId:string,jobId:string,metadata:SpacePresentationMetadata,logo?:Buffer){
 const db=supabaseAdmin();
 const job=await db.from("space_design_jobs").select("action,state").eq("id",jobId).eq("user_id",userId).single();
 if(job.error||job.data?.action!=="presentation"||job.data?.state!=="claimed")throw Error("presentation_not_claimed");
 const source=await db.rpc("space_design_export_source",{p_user:userId,p_job:jobId});
 const original=await db.rpc("space_design_export_original",{p_user:userId,p_job:jobId});
 if(source.error||original.error||!source.data||!original.data)throw Error("source_unavailable");
 const bucket=await db.storage.getBucket("studio-final-private");
 if(bucket.error||bucket.data?.public!==false)throw Error("private_storage_required");
 async function read(path:string,sha:string){
 if(!/^[a-f0-9]{64}$/.test(sha))throw Error("invalid_sha");
 const result=await db.storage.from("studio-final-private").download(path);
 if(result.error||!result.data||result.data.size>25000000)throw Error("asset_unavailable");
 const bytes=Buffer.from(await result.data.arrayBuffer());
 if(createHash("sha256").update(bytes).digest("hex")!==sha)throw Error("asset_integrity");
 return bytes;
 }
 const s=source.data,o=original.data;
 if(s.path!=="space-design/"+userId+"/"+s.sourceJobId+"/"+s.sha||o.path!=="space-design-input/"+userId+"/"+o.projectId+"/"+o.sha)throw Error("invalid_path");
 if(logo&&logo.length>2000000)throw Error("logo_size");
 const [before,after]=await Promise.all([read(o.path,o.sha),read(s.path,s.sha)]);
 return renderSpacePresentation(metadata,[{original:before,design:after,label:o.label}],logo);
}
// Metadata and logo must be bound to the immutable paid request before dispatch.
// Single-view export preparation; multi-view presentation needs a separate validated manifest.
