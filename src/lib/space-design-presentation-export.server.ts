import "server-only";
import {supabaseAdmin} from "@/lib/supabase";
import {createHash} from "node:crypto";
import {renderSpacePresentation} from "./space-design-presentation.server";
import {readSpaceExportOptions} from "./space-design-export-options.server";
export async function preparePaidSpacePresentation(userId:string,jobId:string){
 const request=await readSpaceExportOptions(userId,jobId);
 if(request.action!=="presentation")throw Error("invalid_presentation_options");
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
 const project=await db.from("space_design_projects").select("title").eq("id",o.projectId).eq("user_id",userId).single();
 const binding=await db.from("space_design_project_outputs").select("tier").eq("job_id",s.sourceJobId).eq("user_id",userId).single();
 if(project.error||!project.data||binding.error||!binding.data)throw Error("presentation_metadata_unavailable");
 const metadata={projectTitle:project.data.title,brandName:request.options.brandName,spaceType:"",area:o.label,style:"",level:binding.data.tier,language:request.options.language};
 const manifest=await db.rpc("space_design_presentation_pages",{p_user:userId,p_job:jobId});
 if(manifest.error||!Array.isArray(manifest.data)||manifest.data.length<1||manifest.data.length>24)throw Error("presentation_manifest_unavailable");
 const pages=[];
 let totalBytes=0;
 for(const page of manifest.data){
 if(page.projectId!==o.projectId||page.designPath!=="space-design/"+userId+"/"+page.sourceJobId+"/"+page.designSha||page.originalPath!=="space-design-input/"+userId+"/"+page.projectId+"/"+page.originalSha)throw Error("invalid_page_path");
 const [before,after]=await Promise.all([read(page.originalPath,page.originalSha),read(page.designPath,page.designSha)]);
 totalBytes+=before.length+after.length;
 if(totalBytes>80000000)throw Error("presentation_input_limit");
 pages.push({original:before,design:after,label:page.label});
 }
 const logo=request.options.logoId?await read("space-design-logo/"+userId+"/"+request.options.logoId,request.options.logoId):undefined;
 if(logo&&logo.length>2000000)throw Error("logo_size");
 return renderSpacePresentation(metadata,pages,logo);
}
// Brand and language are immutable; project title is current server-owned metadata. Logo remains gated.
// Ordered multi-view manifest is resolved from owned captured designs.
