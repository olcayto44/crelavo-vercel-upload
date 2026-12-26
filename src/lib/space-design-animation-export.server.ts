import "server-only";
import sharp from "sharp";
import {createHash} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
import {prepareSpaceAnimation} from "./space-design-animation";
import {estimatePoyoMagi} from "./model-poyo-task-contract";
import type {SpaceGeometryReview} from "./space-design-quality";
export async function prepareBoundSpaceAnimation(userId:string,jobId:string,frames:{originalUrl:string;designUrl:string;review:SpaceGeometryReview;originalBytes:Buffer;designBytes:Buffer},mediaOrigin:string,ratio:string,duration:number){
 const db=supabaseAdmin();
 const job=await db.from("space_design_jobs").select("action,state").eq("id",jobId).eq("user_id",userId).single();
 if(job.error||job.data?.action!=="animation"||job.data?.state!=="claimed")throw Error("animation_not_claimed");
 const [source,original]=await Promise.all([db.rpc("space_design_export_source",{p_user:userId,p_job:jobId}),db.rpc("space_design_export_original",{p_user:userId,p_job:jobId})]);
 if(source.error||original.error||!source.data||!original.data)throw Error("source_unavailable");
 const s=source.data,o=original.data;
 if(!/^[a-f0-9]{64}$/.test(s.sha)||!/^[a-f0-9]{64}$/.test(o.sha))throw Error("invalid_source_hash");
 const bucket=await db.storage.getBucket("studio-final-private");
 if(bucket.error||bucket.data?.public!==false)throw Error("private_storage_required");
 if(s.path!=="space-design/"+userId+"/"+s.sourceJobId+"/"+s.sha||o.path!=="space-design-input/"+userId+"/"+o.projectId+"/"+o.sha)throw Error("invalid_source_path");
 for(const [bytes,sha] of [[frames.originalBytes,o.sha],[frames.designBytes,s.sha]] as const){if(!Buffer.isBuffer(bytes)||bytes.length<1||bytes.length>25000000||createHash("sha256").update(bytes).digest("hex")!==sha)throw Error("animation_source_integrity");}
 const mime=async(bytes:Buffer)=>{const m=await sharp(bytes,{limitInputPixels:24000000}).metadata();if(!m.width||!m.height||!["jpeg","png","webp"].includes(m.format||""))throw Error("unsupported_frame_format");return "image/"+m.format;};
 const [originalMime,designMime]=await Promise.all([mime(frames.originalBytes),mime(frames.designBytes)]);
 const request=prepareSpaceAnimation({kind:"image",url:frames.originalUrl,assetId:o.sha,bytes:frames.originalBytes.length,mime:originalMime},{kind:"image",url:frames.designUrl,assetId:s.sha,bytes:frames.designBytes.length,mime:designMime},frames.review,mediaOrigin,ratio,duration);
 return {request,estimate:estimatePoyoMagi(duration),dispatchEnabled:false as const};
}
// Preparation only: trusted worker must stage exact verified bytes, bind URL/hash pairs,
// verify current entitlement and rates, and persist provider task receipt before polling.
