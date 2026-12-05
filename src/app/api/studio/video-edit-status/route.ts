import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit,rateLimitResponse} from "@/lib/security";
import {z} from "zod";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
export async function GET(req:Request){
 if(process.env.VERCEL_ENV==="production"||process.env.NEXT_PUBLIC_SUPABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||process.env.CRELAVO_STUDIO_VIDEO_EDIT_STATUS_TEST_ENABLED!=="1")return reply({ok:false,code:"edit_status_disabled"},503);
 const token=bearerTokenFromRequest(req);if(!token)return reply({ok:false,code:"sign_in"},401);
 const id=z.string().uuid().safeParse(new URL(req.url).searchParams.get("id"));
 if(!id.success)return reply({ok:false,code:"invalid_id"},400);
 try{
  const db=supabaseAdmin(),auth=await db.auth.getUser(token);
  const user=auth.data.user;
  if(auth.error||!user?.id||!(user.email_confirmed_at||user.confirmed_at))return reply({ok:false,code:"verified_session_required"},401);
  if(process.env.CRELAVO_STUDIO_VIDEO_EDIT_QUOTE_CANARY_ID!==user.id)return reply({ok:false,code:"test_account_required"},403);
  const limit=rateLimit({key:"studio-video-edit-status:"+user.id,limit:30,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
  const res=await db.from("studio_video_edit_reservations").select("id,project_id,operation,target,credits,state,created_at").eq("id",id.data).eq("user_id",user.id).maybeSingle();
  if(res.error||!res.data)return reply({ok:false,code:"edit_not_found"},404);
  const row=res.data;
  const attempt=await db.from("studio_video_edit_attempts").select("state").eq("reservation_id",row.id).maybeSingle();
  if(attempt.error)return reply({ok:false,code:"edit_status_unavailable"},503);
  let delivery=null;
  if(row.state==="settled"){
   const receipt=await db.from("studio_video_edit_cost_receipts").select("actual_micro_usd,outcome").eq("reservation_id",row.id).maybeSingle();
   if(attempt.data?.state!=="completed_review"||receipt.error||!receipt.data||receipt.data.outcome!=="delivered"||!Number.isSafeInteger(Number(receipt.data.actual_micro_usd))||Number(receipt.data.actual_micro_usd)<=0)return reply({ok:false,code:"delivery_cost_review_required"},409);
   const proof=await db.from("studio_video_edit_artifacts").select("object_path,sha256,bytes,width,height,duration_ms,mime").eq("reservation_id",row.id).maybeSingle();
   const expected=user.id+"/"+row.project_id+"/"+row.id+".mp4";
   if(proof.error||!proof.data||proof.data.object_path!==expected||proof.data.mime!=="video/mp4")return reply({ok:false,code:"delivery_review_required"},409);
   const bucket=await db.storage.getBucket("studio-video-edit-results");
   if(bucket.error||bucket.data?.public!==false)return reply({ok:false,code:"delivery_unavailable"},503);
   const signed=await db.storage.from("studio-video-edit-results").createSignedUrl(expected,300);
   if(signed.error||!signed.data?.signedUrl)return reply({ok:false,code:"delivery_unavailable"},503);
   delivery={url:signed.data.signedUrl,expiresIn:300,sha256:proof.data.sha256,bytes:proof.data.bytes,width:proof.data.width,height:proof.data.height,durationMs:proof.data.duration_ms,mime:proof.data.mime};
  }
  return reply({ok:true,reservation:row,providerState:attempt.data?.state||null,delivery,dispatchEnabled:false});
 }catch{return reply({ok:false,code:"edit_status_unavailable"},503)}
}
