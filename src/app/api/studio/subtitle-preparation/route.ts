import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit,rateLimitResponse} from "@/lib/security";
import {z} from "zod";
import {randomUUID} from "node:crypto";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
const enabled=()=>process.env.VERCEL_ENV!=="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://bwzxdxqgrgbsvndinmrv.supabase.co"&&process.env.CRELAVO_STUDIO_SUBTITLE_PREP_TEST_ENABLED==="1";
const scope=z.strictObject({projectId:z.string().uuid(),assetId:z.string().uuid()});
export async function POST(req:Request){
 if(!enabled())return reply({ok:false,code:"subtitle_preparation_disabled"},503);
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({ok:false,code:"invalid_origin"},403);
 const token=bearerTokenFromRequest(req);if(!token)return reply({ok:false,code:"sign_in"},401);
 try{
  const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
  if(auth.error||!user?.id||!(user.email_confirmed_at||user.confirmed_at))return reply({ok:false,code:"verified_session_required"},401);
  if(process.env.CRELAVO_STUDIO_VIDEO_EDIT_QUOTE_CANARY_ID!==user.id)return reply({ok:false,code:"test_account_required"},403);
  const rate=rateLimit({key:"subtitle-preparation:"+user.id,limit:8,windowMs:60000});if(!rate.allowed)return rateLimitResponse(rate.resetAt);
  const reader=req.body?.getReader();if(!reader)return reply({ok:false,code:"invalid_input"},400);
  const chunks:Uint8Array[]=[];let size=0;
  try{for(;;){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>2048){await reader.cancel();return reply({ok:false,code:"invalid_input"},413);}chunks.push(part.value);}}finally{reader.releaseLock();}
  let input;try{input=scope.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));}catch{return reply({ok:false,code:"invalid_input"},400);}
  const project=await db.from("studio_projects").select("id").eq("id",input.projectId).eq("user_id",user.id).in("category",["video_tools","video_clipping"]).maybeSingle();
  if(project.error||!project.data)return reply({ok:false,code:"project_not_found"},404);
  const a=await db.from("studio_assets").select("id,object_path,byte_size,content_type").eq("id",input.assetId).eq("project_id",input.projectId).eq("user_id",user.id).eq("kind","video").eq("bucket_id","studio-private").maybeSingle();
  if(a.error||!a.data||a.data.content_type!=="video/mp4"||!a.data.object_path.startsWith(user.id+"/"+input.projectId+"/"))return reply({ok:false,code:"verified_source_required"},409);
  const short=await db.from("studio_video_edit_proofs").select("sha256,duration_ms,bytes").eq("asset_id",input.assetId).eq("project_id",input.projectId).eq("user_id",user.id).maybeSingle();
  if(short.error)return reply({ok:false,code:"preparation_unavailable"},503);
  let proof=short.data&&short.data.duration_ms<=30500&&Number(short.data.bytes)<=50000000&&Number(short.data.bytes)===Number(a.data.byte_size)?short.data:null;
  if(!proof&&process.env.CRELAVO_STUDIO_SUBTITLE_LONG_TEST_ENABLED==="1"){
   const long=await db.from("studio_subtitle_source_proofs").select("sha256,duration_ms,bytes,object_path").eq("asset_id",input.assetId).eq("project_id",input.projectId).eq("user_id",user.id).maybeSingle();
   if(long.error)return reply({ok:false,code:"preparation_unavailable"},503);
   if(long.data&&long.data.object_path===a.data.object_path&&long.data.duration_ms>30500&&long.data.duration_ms<=600000&&Number(long.data.bytes)<=90000000&&Number(long.data.bytes)===Number(a.data.byte_size))proof=long.data;
  }
  if(!proof)return reply({ok:false,code:"verified_source_required"},409);
  const lookup=()=>db.from("studio_subtitle_preparation_jobs").select("id,state,duration_ms").eq("user_id",user.id).eq("project_id",input.projectId).eq("asset_id",input.assetId).eq("source_sha256",proof!.sha256).maybeSingle();
  const old=await lookup();if(old.error)return reply({ok:false,code:"preparation_unavailable"},503);
  if(old.data)return reply({ok:true,job:old.data,paidDispatch:false,idempotent:true});
  const inserted=await db.from("studio_subtitle_preparation_jobs").insert({id:randomUUID(),user_id:user.id,project_id:input.projectId,asset_id:input.assetId,source_sha256:proof.sha256,duration_ms:proof.duration_ms}).select("id,state,duration_ms").single();
  if(inserted.error){if(inserted.error.code==="23505"){const again=await lookup();if(!again.error&&again.data)return reply({ok:true,job:again.data,paidDispatch:false,idempotent:true});}return reply({ok:false,code:"preparation_unavailable"},503);}
  return reply({ok:true,job:inserted.data,paidDispatch:false,idempotent:false},201);
 }catch{return reply({ok:false,code:"preparation_unavailable"},503);}
}
export async function GET(req:Request){
 if(!enabled())return reply({ok:false,code:"subtitle_preparation_disabled"},503);
 const token=bearerTokenFromRequest(req);if(!token)return reply({ok:false,code:"sign_in"},401);
 const project=z.string().uuid().safeParse(new URL(req.url).searchParams.get("project"));
 if(!project.success)return reply({ok:false,code:"invalid_project"},400);
 try{
  const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
  if(auth.error||!user?.id||!(user.email_confirmed_at||user.confirmed_at))return reply({ok:false,code:"verified_session_required"},401);
  if(process.env.CRELAVO_STUDIO_VIDEO_EDIT_QUOTE_CANARY_ID!==user.id)return reply({ok:false,code:"test_account_required"},403);
  const rate=rateLimit({key:"subtitle-preparation-list:"+user.id,limit:30,windowMs:60000});if(!rate.allowed)return rateLimitResponse(rate.resetAt);
  const jobs=await db.from("studio_subtitle_preparation_jobs").select("id,asset_id,state,duration_ms,created_at").eq("user_id",user.id).eq("project_id",project.data).order("created_at",{ascending:false}).limit(30);
  if(jobs.error)return reply({ok:false,code:"preparation_unavailable"},503);
  return reply({ok:true,projectId:project.data,jobs:jobs.data||[],paidDispatch:false});
 }catch{return reply({ok:false,code:"preparation_unavailable"},503);}
}
