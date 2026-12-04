import {z} from "zod";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
export async function GET(request:Request){
 if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="feat/studio-live-video-settings-20261129"||process.env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"||process.env.NEXT_PUBLIC_SUPABASE_URL!==origin||process.env.STUDIO_MEDIA_DELIVERY_TEST_ENABLED!=="1")return noStoreJson({ok:false,code:"media_pilot_disabled"},{status:403});
 try{
 const token=bearerTokenFromRequest(request);if(!token)return noStoreJson({ok:false,code:"sign_in"},{status:401});
 const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
 if(auth.error||!user?.email_confirmed_at)return noStoreJson({ok:false,code:"verified_session_required"},{status:401});
 if(user.id!==process.env.STUDIO_MEDIA_DELIVERY_TEST_USER_ID)return noStoreJson({ok:false,code:"test_account_required"},{status:403});
 const category=z.enum(["avatar","talking_video","virtual_model_studio","lip_sync","voice_clone"]).safeParse(new URL(request.url).searchParams.get("category"));
 if(!category.success)return noStoreJson({ok:false,code:"invalid_category"},{status:400});
 const limit=rateLimit({key:"studio-media-status:"+user.id,limit:15,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 const projects=await db.from("studio_projects").select("id").eq("user_id",user.id).eq("category",category.data).order("updated_at",{ascending:false}).limit(50);
 if(projects.error)throw Error("project_read");
 const ids=(projects.data??[]).map(p=>p.id);
 if(!ids.length)return noStoreJson({ok:true,entries:[],dispatchEnabled:false,fixtureOnly:true});
 const jobs=await db.from("studio_media_rehearsal_jobs").select("id,project_id,operation,state,credits,identity_binding,artifact_sha,artifact_bytes").eq("user_id",user.id).in("project_id",ids).order("id",{ascending:false}).limit(30);
 if(jobs.error)throw Error("job_read");
 const rows=jobs.data??[],jobIds=rows.map(j=>j.id);
 const attempts=jobIds.length?await db.from("studio_media_dispatch_attempts").select("job_id,state").in("job_id",jobIds):{data:[],error:null};
 if(attempts.error)throw Error("attempt_read");
 return noStoreJson({ok:true,entries:rows.map(j=>({id:j.id,projectId:j.project_id,operation:j.operation,state:j.state,credits:j.credits,identityBound:!!j.identity_binding,attemptState:attempts.data?.find(a=>a.job_id===j.id)?.state??null,downloadEnabled:j.state==="settled"&&!!j.artifact_sha&&!!j.artifact_bytes})),dispatchEnabled:false,fixtureOnly:true});
 }catch{return noStoreJson({ok:false,code:"media_status_unavailable"},{status:503});}
}
