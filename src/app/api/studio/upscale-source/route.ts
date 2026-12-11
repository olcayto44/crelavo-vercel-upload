import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit,rateLimitResponse} from "@/lib/security";
import {z} from "zod";
import {buildUpscaleDraftEstimate,upscaleDraftCreditPreflight} from "@/lib/studio-upscale-draft-estimate";
export const runtime="nodejs",dynamic="force-dynamic";
const origin="https://www.crelavo.com",dbOrigin="https://yahegfagwxvixjnybkaw.supabase.co";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
const uuid=z.string().uuid();
const input=z.strictObject({project:uuid,asset:uuid});
async function session(req:Request){
 if(process.env.VERCEL_ENV!=="production"||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!==dbOrigin||new URL(req.url).origin!==origin)return null;
 const token=bearerTokenFromRequest(req);if(!token)return null;
 const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
 if(auth.error||!user?.id||!user.email_confirmed_at)return null;
 return {db,user};
}
export async function GET(req:Request){
 try{
  const s=await session(req);if(!s)return reply({ok:false,code:"verified_session_required"},401);
  const {db,user}=s,project=uuid.safeParse(new URL(req.url).searchParams.get("project"));if(!project.success)return reply({ok:false,code:"invalid_project"},400);
  const limit=rateLimit({key:"upscale-source-list:"+user.id,limit:30,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
  const p=await db.from("studio_projects").select("id").eq("id",project.data).eq("user_id",user.id).in("category",["video_tools","video_clipping"]).neq("status","archived").maybeSingle();
  if(p.error||!p.data)return reply({ok:false,code:"project_not_found"},404);
  const asset=new URL(req.url).searchParams.get("asset");
  if(asset!==null){
   if(!uuid.safeParse(asset).success)return reply({ok:false,code:"invalid_source"},400);
   const [a,j,pf,t,w]=await Promise.all([
    db.from("studio_assets").select("id,byte_size,object_path").eq("id",asset).eq("user_id",user.id).eq("project_id",project.data).eq("kind","video").eq("bucket_id","studio-private").eq("content_type","video/mp4").maybeSingle(),
    db.from("studio_upscale_source_jobs").select("state,object_path,bytes").eq("asset_id",asset).eq("user_id",user.id).eq("project_id",project.data).order("created_at",{ascending:false}).limit(1).maybeSingle(),
    db.from("studio_video_edit_proofs").select("asset_id,project_id,user_id,width,height,duration_ms,bytes,mime,sha256,proof_version,verified_at").eq("asset_id",asset).eq("user_id",user.id).eq("project_id",project.data).maybeSingle(),
    db.from("studio_video_edit_tariffs").select("version,operation,target,model,micro_usd_per_second,credits_per_second,min_billable_seconds,max_seconds,enabled").eq("operation","upscale").limit(4),
    db.from("credit_balances").select("balance,reserved").eq("user_id",user.id).maybeSingle()
   ]);
   if(a.error||j.error||pf.error||t.error)return reply({ok:false,code:"estimate_unavailable"},503);
   if(!a.data||j.data?.state!=="verified"||j.data.object_path!==a.data.object_path||Number(j.data.bytes)!==Number(a.data.byte_size)||!pf.data)return reply({ok:false,code:"source_verification_required"},409);
   try{
    const estimate=buildUpscaleDraftEstimate({...pf.data,bytes:Number(pf.data.bytes)},t.data,{owner:user.id,project:project.data,asset,bytes:Number(a.data.byte_size)});
    const wallet=w.error?null:w.data;
    const creditPreflight=upscaleDraftCreditPreflight(wallet,estimate);
    return reply({ok:true,projectId:project.data,assetId:asset,...estimate,...creditPreflight});
   }catch{return reply({ok:false,code:"estimate_unavailable"},409)}
  }
  const [r,j,g,proofs]=await Promise.all([
   db.from("studio_assets").select("id,label,byte_size").eq("user_id",user.id).eq("project_id",project.data).eq("kind","video").eq("bucket_id","studio-private").eq("content_type","video/mp4").gte("byte_size",32).lte("byte_size",50000000).order("created_at",{ascending:false}).limit(30),
   db.from("studio_upscale_source_jobs").select("id,asset_id,state,created_at").eq("user_id",user.id).eq("project_id",project.data).order("created_at",{ascending:false}).limit(30),
   db.from("studio_upscale_source_release").select("enabled").eq("singleton",true).single(),
   db.from("studio_video_edit_proofs").select("asset_id,sha256,verified_at").eq("user_id",user.id).eq("project_id",project.data).limit(30)
  ]);
  if(r.error||j.error||g.error||proofs.error)return reply({ok:false,code:"source_unavailable"},503);
  return reply({ok:true,projectId:project.data,enabled:g.data?.enabled===true,paidDispatch:false,sources:(r.data||[]).map(a=>({id:a.id,label:String(a.label||"Video").slice(0,130),bytes:Number(a.byte_size),state:j.data?.find(x=>x.asset_id===a.id)?.state||"not_verified",verifiedSha:proofs.data?.find(x=>x.asset_id===a.id&&Date.now()-Date.parse(x.verified_at)>=0&&Date.now()-Date.parse(x.verified_at)<=86400000)?.sha256??null}))});
 }catch{return reply({ok:false,code:"source_unavailable"},503)}
}
export async function POST(req:Request){
 if(req.headers.get("origin")!==origin)return reply({ok:false,code:"invalid_origin"},403);
 try{
  const s=await session(req);if(!s)return reply({ok:false,code:"verified_session_required"},401);
  const limit=rateLimit({key:"upscale-source-request:"+s.user.id,limit:5,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
  const reader=req.body?.getReader();if(!reader)return reply({ok:false,code:"invalid_input"},400);
  const chunks:Uint8Array[]=[];let n=0;
  try{for(;;){const p=await reader.read();if(p.done)break;n+=p.value.byteLength;if(n>1024){await reader.cancel();return reply({ok:false,code:"invalid_input"},413)}chunks.push(p.value)}}finally{reader.releaseLock()}
  const parsed=input.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));if(!parsed.success)return reply({ok:false,code:"invalid_input"},400);
  const r=await s.db.rpc("studio_upscale_source_request",{p_user:s.user.id,p_project:parsed.data.project,p_asset:parsed.data.asset});
  if(r.error||!r.data||typeof r.data.state!=="string"||!["closed","denied","limit","queued","claimed","verified","rejected"].includes(r.data.state))return reply({ok:false,code:"source_unavailable"},503);
  return reply({ok:true,state:r.data.state,projectId:parsed.data.project,paidDispatch:false});
 }catch{return reply({ok:false,code:"source_unavailable"},503)}
}
