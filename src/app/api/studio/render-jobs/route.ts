import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {z} from "zod";
import {checkTrackedMp4PilotTimeline} from "@/lib/studio-tracked-render-policy";
export const runtime="nodejs",dynamic="force-dynamic";
const origin="https://www.crelavo.com",dbOrigin="https://yahegfagwxvixjnybkaw.supabase.co",workerOrigin="https://mp4-worker-staging.up.railway.app";
const uuid=z.string().uuid(),bodySchema=z.strictObject({projectId:uuid,timelineVersionId:uuid,requestId:uuid});
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private,no-store","X-Robots-Tag":"noindex,nofollow"}});
async function session(req:Request){
 if(process.env.VERCEL_ENV!=="production"||new URL(req.url).origin!==origin||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!==dbOrigin)return null;
 const token=bearerTokenFromRequest(req);if(!token)return null;
 const db=supabaseAdmin(),a=await db.auth.getUser(token);return a.error||!a.data.user?.email_confirmed_at?null:{db,user:a.data.user};
}
export async function GET(req:Request){
 try{
  const s=await session(req);if(!s)return reply({ok:false,error:"Verified sign-in required"},401);
  const u=new URL(req.url),id=u.searchParams.get("job");
  if(id&&!uuid.safeParse(id).success)return reply({ok:false,error:"Invalid job"},400);
  let query=s.db.from("studio_render_jobs").select("id,project_id,status,format,created_at,error_code,output_bucket,output_path").eq("user_id",s.user.id).eq("format","mp4").order("created_at",{ascending:false}).limit(25);
  if(id)query=query.eq("id",id);
  const result=await query;if(result.error)return reply({ok:false,error:"History unavailable"},503);
  const rows=result.data??[],jobs=rows.map(({output_bucket,output_path,...j})=>j);
  if(id&&!rows.length)return reply({ok:false,error:"Job not found"},404);
  if(id&&(u.searchParams.get("download")==="1"||u.searchParams.get("preview")==="1")){
   const j=rows[0],path=s.user.id+"/"+j.project_id+"/renders/"+j.id+".mp4";
   if(j.status!=="ready"||j.output_bucket!=="studio-private"||j.output_path!==path)return reply({ok:false,error:"Output not ready"},409);
   const bucket=await s.db.storage.getBucket("studio-private");if(bucket.error||bucket.data?.public!==false)return reply({ok:false,error:"Private storage unavailable"},503);
   const signed=await s.db.storage.from("studio-private").createSignedUrl(path,300,u.searchParams.get("download")==="1"?{download:"crelavo-studio-export.mp4"}:undefined);
   if(signed.error||!signed.data?.signedUrl)return reply({ok:false,error:"Download unavailable"},503);
   const link=new URL(signed.data.signedUrl);
   if(link.origin!==dbOrigin||link.pathname!=="/storage/v1/object/sign/studio-private/"+path||!link.searchParams.get("token"))return reply({ok:false,error:"Download scope invalid"},503);
   return reply({ok:true,job:jobs[0],downloadUrl:link.href});
  }
  return reply({ok:true,jobs});
 }catch{return reply({ok:false,error:"Render history unavailable"},503)}
}
export async function POST(req:Request){
 if(req.headers.get("origin")!==origin)return reply({ok:false,error:"Invalid origin"},403);
 try{
  const s=await session(req);if(!s)return reply({ok:false,error:"Verified sign-in required"},401);
  const reader=req.body?.getReader();if(!reader)return reply({ok:false,error:"Invalid request"},400);
  let bytes=0;const parts:Uint8Array[]=[];try{for(;;){const p=await reader.read();if(p.done)break;bytes+=p.value.byteLength;if(bytes>4096){await reader.cancel();return reply({ok:false,error:"Request too large"},413)}parts.push(p.value)}}finally{reader.releaseLock()}
  let raw:unknown;try{raw=JSON.parse(Buffer.concat(parts).toString("utf8"))}catch{return reply({ok:false,error:"Invalid request"},400);}
  const input=bodySchema.safeParse(raw);if(!input.success)return reply({ok:false,error:"Invalid request"},400);
  const x=input.data;
  const old=await s.db.from("studio_render_jobs").select("id,status,project_id,timeline_version_id").eq("user_id",s.user.id).eq("format","mp4").eq("request_id",x.requestId).maybeSingle();
  if(old.error)return reply({ok:false,error:"History unavailable"},503);
  if(old.data){if(old.data.project_id!==x.projectId||old.data.timeline_version_id!==x.timelineVersionId)return reply({ok:false,error:"Request conflict"},409);return reply({ok:true,job:{id:old.data.id,status:old.data.status},creditsReserved:false},202);}
  if(process.env.CRELAVO_TRACKED_MP4_ADMISSION_ENABLED!=="1"||process.env.STUDIO_RENDER_WORKER_URL!==workerOrigin||!process.env.STUDIO_TRACKED_MP4_READY_KEY)return reply({ok:false,error:"MP4 admission is closed; no job or charge created"},503);
  const v=await s.db.from("studio_timeline_versions").select("timeline").eq("id",x.timelineVersionId).eq("project_id",x.projectId).eq("user_id",s.user.id).maybeSingle();
  if(v.error||!v.data)return reply({ok:false,error:"Timeline not found"},404);
  try{checkTrackedMp4PilotTimeline(v.data.timeline)}catch{return reply({ok:false,error:"Tracked MP4 pilot limits: 9:16, 480/720p, 1–3 MP4 clips, 30 seconds, no overlays or extra audio."},409);}
  const ready=await fetch(workerOrigin+"/worker/ready",{headers:{Authorization:"Bearer "+process.env.STUDIO_TRACKED_MP4_READY_KEY},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!ready.ok)return reply({ok:false,error:"Worker unavailable"},503);
  const state=await ready.json();if(state?.ok!==true||state.queueEnabled!==true||state.trackedMp4Ready!==true||state.contract!=="tracked-mp4-v1")return reply({ok:false,error:"Worker unavailable"},503);
  const result=await s.db.rpc("studio_tracked_mp4_admit",{p_user:s.user.id,p_project:x.projectId,p_version:x.timelineVersionId,p_request:x.requestId});
  if(result.error||!result.data?.id)return reply({ok:false,error:"Request not accepted; check history before retry"},409);
  return reply({ok:true,job:result.data,creditsReserved:false},202);
 }catch{return reply({ok:false,error:"Request unavailable; check history before retry"},503)}
}
