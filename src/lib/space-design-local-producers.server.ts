import "server-only";
import sharp from "sharp";
import {validateSpaceAnimationVideo} from "./space-design-video-quality.server";
import {readSpaceExportOptions} from "./space-design-export-options.server";
import {supabaseAdmin} from "@/lib/supabase";
import {createHash} from "node:crypto";
import {preparePaidSpaceImage} from "./space-design-image-export.server";
import {preparePaidSpacePresentation} from "./space-design-presentation-export.server";
import {preparePaidSpaceTransition} from "./space-design-transition-export.server";
import {reviewSpaceImages} from "./space-design-review.server";
type Job={userId:string;jobId:string;action:string};
async function produce(job:Job){
 const db=supabaseAdmin(),{userId,jobId}=job;
 const [s,o,b]=await Promise.all([db.rpc("space_design_export_source",{p_user:userId,p_job:jobId}),db.rpc("space_design_export_original",{p_user:userId,p_job:jobId}),db.storage.getBucket("studio-final-private")]);
 if(s.error||o.error||b.error||b.data?.public!==false||!s.data||!o.data)throw Error("source_unavailable");
 if(s.data.path!=="space-design/"+userId+"/"+s.data.sourceJobId+"/"+s.data.sha||o.data.path!=="space-design-input/"+userId+"/"+o.data.projectId+"/"+o.data.sha)throw Error("source_scope");
 async function read(path:string,sha:string){const r=await db.storage.from("studio-final-private").download(path);if(r.error||!r.data||r.data.size<1||r.data.size>25000000)throw Error("source_size");const bytes=Buffer.from(await r.data.arrayBuffer());if(createHash("sha256").update(bytes).digest("hex")!==sha)throw Error("source_hash");return bytes;}
 const [original,design]=await Promise.all([read(o.data.path,o.data.sha),read(s.data.path,s.data.sha)]);
 const geometry=await reviewSpaceImages(original,design);
 if(!geometry.approved)throw Error("geometry_rejected");
 const output=job.action==="presentation"?await preparePaidSpacePresentation(userId,jobId):job.action==="transition"?await preparePaidSpaceTransition(userId,jobId):await preparePaidSpaceImage(userId,jobId);
 const bytes=Buffer.isBuffer(output)?output:output.bytes;
 if(!Buffer.isBuffer(bytes)||!bytes.length)throw Error("invalid_output");
 if(job.action==="transition")await validateSpaceAnimationVideo(bytes,5);
 else if(job.action==="presentation"){
 const opts=await readSpaceExportOptions(userId,jobId);
 if(opts.action!=="presentation")throw Error("pdf_options_missing");
 const pdf=bytes.toString("latin1");
 if(!pdf.startsWith("%PDF-")||!pdf.trimEnd().endsWith("%%EOF")||(pdf.match(/\/Type\s*\/Page\b/g)||[]).length!==opts.options.sourceJobIds.length)throw Error("pdf_structure_mismatch");
 }else{
 const target=({"hd":1920,"2k":2560,"4k":3840} as Record<string,number>)[job.action];
 const meta=await sharp(bytes,{limitInputPixels:24000000}).metadata();
 if(!target||meta.format!=="jpeg"||Math.max(meta.width||0,meta.height||0)!==target)throw Error("image_output_mismatch");
 await sharp(bytes,{limitInputPixels:24000000}).stats();
 }
 return {bytes,original,design,review:geometry.review};
}
export const spaceLocalProducers={hd:produce,"2k":produce,"4k":produce,presentation:produce,transition:produce};
// Runtime registration and independent output validation remain gated.
