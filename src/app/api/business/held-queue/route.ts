import {z} from "zod";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
import {heldMediaPilotEnabled} from "@/lib/business-held-media";
export const dynamic="force-dynamic";
async function owner(request:Request){const token=bearerTokenFromRequest(request);if(!token)return null;const auth=await supabaseAdmin().auth.getUser(token);return !auth.error&&auth.data.user?.email_confirmed_at?auth.data.user.id:null}
export async function GET(request:Request){
 try{const user=await owner(request);if(!user)return noStoreJson({error:"Verified session required."},{status:401});if(!heldMediaPilotEnabled(user))return noStoreJson({enabled:false,entries:[],dispatchEnabled:false});
 const db=supabaseAdmin();const r=await db.from("business_media_queue").select("id,kind,state,approved_at,cancelled_at,video_job_id,image_job_id").eq("user_id",user).order("approved_at",{ascending:false}).limit(50);
 if(r.error)throw Error("queue_unavailable");
 const rows=r.data??[],vIds=rows.flatMap(q=>q.video_job_id?[q.video_job_id]:[]),iIds=rows.flatMap(q=>q.image_job_id?[q.image_job_id]:[]);
 const [va,ia,vj,ij]=await Promise.all([
 vIds.length?db.from("business_creative_video_attempts").select("job_id,state").in("job_id",vIds):Promise.resolve({data:[],error:null}),
 iIds.length?db.from("business_creative_image_attempts").select("job_id,state").in("job_id",iIds):Promise.resolve({data:[],error:null}),
 vIds.length?db.from("business_creative_video_jobs").select("id,state").eq("user_id",user).in("id",vIds):Promise.resolve({data:[],error:null}),
 iIds.length?db.from("business_creative_image_jobs").select("id,state").eq("user_id",user).in("id",iIds):Promise.resolve({data:[],error:null})
 ]);
 if(va.error||ia.error||vj.error||ij.error)throw Error("queue_unavailable");
 const entries=rows.map(q=>{
 const j=(q.kind==="video"?vj.data:ij.data)?.find(x=>x.id===(q.kind==="video"?q.video_job_id:q.image_job_id));
 const a=(q.kind==="video"?va.data:ia.data)?.find(x=>x.job_id===(q.kind==="video"?q.video_job_id:q.image_job_id));
 if(!j)throw Error("queue_job_unavailable");
 const state=q.state==="cancelled"?"cancelled":j.state==="delivered"||j.state==="settled"?"delivery_review":j.state==="failed"?"failed":a?.state==="accepted"?"provider_processing":a?.state==="claimed"?"submission_review":a||j.state==="reconciliation_required"?"result_review":"held_for_review";
 return {id:q.id,kind:q.kind,state,approved_at:q.approved_at,cancelled_at:q.cancelled_at,cancelEnabled:state==="held_for_review"&&j.state==="reserved"&&!a};
 });
 return noStoreJson({enabled:true,entries,dispatchEnabled:false});
 }catch{return noStoreJson({error:"Queue status unavailable."},{status:503})}
}
export async function POST(request:Request){
 try{const user=await owner(request);if(!user)return noStoreJson({error:"Verified session required."},{status:401});if(!heldMediaPilotEnabled(user))return noStoreJson({error:"Queue pilot disabled."},{status:403});
 const rate=rateLimit({key:"business-queue-cancel:"+user,limit:10,windowMs:60000});if(!rate.allowed)return rateLimitResponse(rate.resetAt);
 const raw=await request.text();if(raw.length>1000)return noStoreJson({error:"Request too large."},{status:413});
 const p=z.strictObject({queueId:z.string().uuid(),confirmCancel:z.literal(true)}).safeParse(JSON.parse(raw));if(!p.success)return noStoreJson({error:"Invalid cancellation."},{status:400});
 const r=await supabaseAdmin().rpc("business_cancel_held_media",{p_user:user,p_queue:p.data.queueId});
 if(r.error||r.data!=="cancelled")return noStoreJson({error:"Cancellation not confirmed. Refresh queue status."},{status:409});
 return noStoreJson({state:"cancelled",dispatchEnabled:false});
 }catch{return noStoreJson({error:"Cancellation outcome unconfirmed."},{status:503})}
}
