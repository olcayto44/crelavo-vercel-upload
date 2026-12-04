import {z} from "zod";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit,noStoreJson,rateLimitResponse} from "@/lib/security";
import {mediaDeliveryBinding,validateMediaSignedURL,verifyMediaSignedRead} from "@/lib/studio-agent/media-rehearsal-delivery";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
export async function GET(request:Request){
 if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="feat/studio-live-video-settings-20261129"||process.env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"||process.env.NEXT_PUBLIC_SUPABASE_URL!==origin||process.env.STUDIO_MEDIA_DELIVERY_TEST_ENABLED!=="1")return noStoreJson({ok:false,code:"delivery_disabled"},{status:403});
 try{
 const token=bearerTokenFromRequest(request);if(!token)return noStoreJson({ok:false,code:"sign_in"},{status:401});
 const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
 if(auth.error||!user?.email_confirmed_at)return noStoreJson({ok:false,code:"verified_session_required"},{status:401});
 if(user.id!==process.env.STUDIO_MEDIA_DELIVERY_TEST_USER_ID)return noStoreJson({ok:false,code:"test_account_required"},{status:403});
 const parsed=z.string().uuid().safeParse(new URL(request.url).searchParams.get("job"));
 if(!parsed.success)return noStoreJson({ok:false,code:"invalid_job"},{status:400});
 const limit=rateLimit({key:"studio-media-delivery:"+user.id,limit:4,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 const id=parsed.data;
 const read=()=>db.from("studio_media_rehearsal_jobs").select("id,user_id,project_id,operation,state,approval_hash,identity_binding,artifact_sha,artifact_bytes,artifact_path,provider_request_id").eq("id",id).eq("user_id",user.id).eq("state","settled").maybeSingle();
 const result=await read();if(result.error||!result.data)return noStoreJson({ok:false,code:"delivery_not_available"},{status:404});
 const p=mediaDeliveryBinding(result.data,user.id,id);
 const rights=async()=>{
 if(p.identity_binding){const r=await db.rpc("studio_get_character_voice_binding",{p_user:user.id,p_project:p.project_id,p_binding:p.identity_binding,p_approval:p.approval_hash});if(r.error||!Array.isArray(r.data)||r.data.length!==1)throw Error("rights_changed");}
 const project=await db.from("studio_projects").select("id").eq("id",p.project_id).eq("user_id",user.id).maybeSingle();if(project.error||!project.data)throw Error("owner_changed");
 const cost=await db.from("studio_media_rehearsal_costs").select("provider_request_id,artifact_sha").eq("job_id",id).maybeSingle();if(cost.error||cost.data?.provider_request_id!==p.provider_request_id||cost.data.artifact_sha!==p.artifact_sha)throw Error("cost_changed");
 };
 await rights();
 const bucket=await db.storage.getBucket("studio-media-results-private");if(bucket.error||bucket.data?.public!==false)throw Error("bucket_unverified");
 const store=db.storage.from("studio-media-results-private");
 const proof=await store.createSignedUrl(p.path,60);if(proof.error||!proof.data?.signedUrl)throw Error("signature_failed");
 await verifyMediaSignedRead(proof.data.signedUrl,p);
 const after=await read();if(after.error||!after.data||JSON.stringify(mediaDeliveryBinding(after.data,user.id,id))!==JSON.stringify(p))throw Error("delivery_changed");
 await rights();
 const signed=await store.createSignedUrl(p.path,60);if(signed.error||!signed.data?.signedUrl)throw Error("signature_failed");
 return noStoreJson({ok:true,mime:p.mime,bytes:p.artifact_bytes,sha256:p.artifact_sha,downloadUrl:validateMediaSignedURL(signed.data.signedUrl,p.path),expiresIn:60,fixtureOnly:true});
 }catch{return noStoreJson({ok:false,code:"delivery_review_required"},{status:409});}
}
