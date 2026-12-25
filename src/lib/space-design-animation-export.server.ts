import "server-only";
import {supabaseAdmin} from "@/lib/supabase";
import {prepareSpaceAnimation} from "./space-design-animation";
import {estimatePoyoMagi} from "./model-poyo-task-contract";
import type {SpaceGeometryReview} from "./space-design-quality";
export async function prepareBoundSpaceAnimation(userId:string,jobId:string,frames:{originalUrl:string;designUrl:string;review:SpaceGeometryReview},mediaOrigin:string,ratio:string,duration:number){
 const db=supabaseAdmin();
 const job=await db.from("space_design_jobs").select("action,state").eq("id",jobId).eq("user_id",userId).single();
 if(job.error||job.data?.action!=="animation"||job.data?.state!=="claimed")throw Error("animation_not_claimed");
 const [source,original]=await Promise.all([db.rpc("space_design_export_source",{p_user:userId,p_job:jobId}),db.rpc("space_design_export_original",{p_user:userId,p_job:jobId})]);
 if(source.error||original.error||!source.data||!original.data)throw Error("source_unavailable");
 const s=source.data,o=original.data;
 if(!/^[a-f0-9]{64}$/.test(s.sha)||!/^[a-f0-9]{64}$/.test(o.sha))throw Error("invalid_source_hash");
 const request=prepareSpaceAnimation({kind:"image",url:frames.originalUrl,assetId:o.sha},{kind:"image",url:frames.designUrl,assetId:s.sha},frames.review,mediaOrigin,ratio,duration);
 return {request,estimate:estimatePoyoMagi(duration),dispatchEnabled:false as const};
}
// Preparation only: trusted worker must stage exact verified bytes, bind URL/hash pairs,
// verify current entitlement and rates, and persist provider task receipt before polling.
