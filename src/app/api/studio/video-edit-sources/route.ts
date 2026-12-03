import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit,rateLimitResponse} from "@/lib/security";
import {z} from "zod";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
export async function GET(req:Request){
 if(process.env.VERCEL_ENV==="production"||process.env.NEXT_PUBLIC_SUPABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||process.env.CRELAVO_STUDIO_VIDEO_EDIT_QUOTE_TEST_ENABLED!=="1")return reply({ok:false,code:"edit_source_list_disabled"},503);
 const token=bearerTokenFromRequest(req);if(!token)return reply({ok:false,code:"sign_in"},401);
 const project=z.string().uuid().safeParse(new URL(req.url).searchParams.get("project"));
 if(!project.success)return reply({ok:false,code:"invalid_project"},400);
 try{
  const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
  if(auth.error||!user?.id||!(user.email_confirmed_at||user.confirmed_at))return reply({ok:false,code:"verified_session_required"},401);
  if(process.env.CRELAVO_STUDIO_VIDEO_EDIT_QUOTE_CANARY_ID!==user.id)return reply({ok:false,code:"test_account_required"},403);
  const limit=rateLimit({key:"studio-edit-sources:"+user.id,limit:20,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
  const p=await db.from("studio_projects").select("id").eq("id",project.data).eq("user_id",user.id).in("category",["video_tools","video_clipping"]).maybeSingle();
  if(p.error||!p.data)return reply({ok:false,code:"project_not_found"},404);
  const a=await db.from("studio_assets").select("id,label,byte_size,object_path,created_at").eq("user_id",user.id).eq("project_id",project.data).eq("kind","video").eq("bucket_id","studio-private").eq("content_type","video/mp4").order("created_at",{ascending:false}).limit(60);
  const proofs=await db.from("studio_video_edit_proofs").select("asset_id,duration_ms,width,height,bytes").eq("project_id",project.data).eq("user_id",user.id);
  if(a.error||proofs.error)return reply({ok:false,code:"source_list_unavailable"},503);
  const lookup=new Map((proofs.data||[]).map(p=>[p.asset_id,p]));
  const longProofs=process.env.CRELAVO_STUDIO_SUBTITLE_LONG_TEST_ENABLED==="1"?await db.from("studio_subtitle_source_proofs").select("asset_id,duration_ms,width,height,bytes,object_path").eq("project_id",project.data).eq("user_id",user.id):null;
  if(longProofs?.error)return reply({ok:false,code:"source_list_unavailable"},503);
  const longLookup=new Map((longProofs?.data||[]).map(p=>[p.asset_id,p]));
  const sources=(a.data||[]).filter(a=>String(a.object_path).startsWith(user.id+"/"+project.data+"/")).map(a=>{const p=lookup.get(a.id),l=longLookup.get(a.id);const verified=!!p&&Number(p.bytes)===Number(a.byte_size)&&Number(p.bytes)<=50000000&&p.duration_ms<=30500;const subtitleVerified=verified||!!l&&l.object_path===a.object_path&&Number(l.bytes)===Number(a.byte_size)&&l.duration_ms>30500&&l.duration_ms<=600000;const info=verified?p:subtitleVerified?l:null;return {id:a.id,label:a.label,verified,subtitleVerified,durationMs:info?.duration_ms||null,width:info?.width||null,height:info?.height||null};});
  const jobs=await db.from("studio_video_edit_reservations").select("id,operation,target,state,credits,created_at").eq("user_id",user.id).eq("project_id",project.data).order("created_at",{ascending:false}).limit(30);
  if(jobs.error)return reply({ok:false,code:"edit_job_list_unavailable"},503);
  return reply({ok:true,projectId:project.data,sources,jobs:jobs.data||[]});
 }catch{return reply({ok:false,code:"source_list_unavailable"},503)}
}
