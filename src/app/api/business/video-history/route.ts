import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {noStoreJson} from "@/lib/security";
import {downloadJobApproved} from "@/lib/business-private-download";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 try{
 const token=bearerTokenFromRequest(request);
 if(!token)return noStoreJson({error:"Sign in required."},{status:401});
 const db=supabaseAdmin(),auth=await db.auth.getUser(token);
 if(auth.error||!auth.data.user||!auth.data.user.email_confirmed_at)return noStoreJson({error:"Verified account required."},{status:401});
 if(process.env.CRELAVO_BUSINESS_ENTITLEMENTS_READ_ENABLED!=="1")return noStoreJson({status:"not_enabled",jobs:[],productionEnabled:false});
 const [jobs,images]=await Promise.all([db.from("business_creative_video_jobs").select("id,model_id,duration,aspect,state,created_at").eq("user_id",auth.data.user.id).order("created_at",{ascending:false}).limit(50),db.from("business_creative_image_jobs").select("id,state,created_at").eq("user_id",auth.data.user.id).order("created_at",{ascending:false}).limit(50)]);
 if(jobs.error||images.error)return noStoreJson({error:"Creative history unavailable."},{status:503});
 const videoIds=(jobs.data??[]).map(j=>j.id),imageIds=(images.data??[]).map(j=>j.id),owner=auth.data.user.id;
 const [cancelledVideos,cancelledImages]=await Promise.all([
 videoIds.length?db.from("business_media_queue").select("video_job_id").eq("user_id",owner).eq("state","cancelled").in("video_job_id",videoIds):Promise.resolve({data:[],error:null}),
 imageIds.length?db.from("business_media_queue").select("image_job_id").eq("user_id",owner).eq("state","cancelled").in("image_job_id",imageIds):Promise.resolve({data:[],error:null})
 ]);
 if(cancelledVideos.error||cancelledImages.error)return noStoreJson({error:"Creative history unavailable."},{status:503});
 const cv=new Set((cancelledVideos.data??[]).map(j=>j.video_job_id)),ci=new Set((cancelledImages.data??[]).map(j=>j.image_job_id));
 return noStoreJson({status:"ready",jobs:[...(jobs.data??[]).map(j=>({id:j.id,kind:"video",model:j.model_id,duration:j.duration,aspect:j.aspect,createdAt:j.created_at,state:cv.has(j.id)?"cancelled":j.state==="delivered"?"delivery_verification_required":j.state==="failed"?"failed":j.state==="reconciliation_required"?"review_required":"reserved",downloadEnabled:j.state==="delivered"&&!cv.has(j.id)&&downloadJobApproved(owner,{kind:"video",jobId:j.id})})),...(images.data??[]).map(j=>({id:j.id,kind:"image",model:"image-01",createdAt:j.created_at,state:ci.has(j.id)?"cancelled":j.state==="settled"?"delivery_verification_required":j.state==="failed"?"failed":j.state==="reconciliation_required"?"review_required":"reserved",downloadEnabled:j.state==="settled"&&!ci.has(j.id)&&downloadJobApproved(owner,{kind:"image",jobId:j.id})}))].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,50),productionEnabled:false});
 }catch{return noStoreJson({error:"Creative history unavailable."},{status:503})}
}
