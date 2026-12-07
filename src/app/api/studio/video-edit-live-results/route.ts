import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit,rateLimitResponse} from "@/lib/security";
import {editResultOrigin,verifiedLiveEditResult,checkedLiveEditUrl} from "@/lib/studio-video-edit-live-results";
import {z} from "zod";
export const runtime="nodejs",dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
export async function GET(req:Request){
 if(process.env.VERCEL_ENV!=="production"||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!==editResultOrigin||new URL(req.url).origin!=="https://www.crelavo.com")return reply({ok:false,code:"unavailable"},503);
 const token=bearerTokenFromRequest(req);if(!token)return reply({ok:false,code:"sign_in"},401);
 const q=new URL(req.url).searchParams,project=z.string().uuid().safeParse(q.get("project")),id=q.get("id");
 if(!project.success||(id!==null&&!z.string().uuid().safeParse(id).success))return reply({ok:false,code:"invalid_scope"},400);
 try{
  const db=supabaseAdmin(),auth=await db.auth.getUser(token),u=auth.data.user;
  if(auth.error||!u?.id||!u.email_confirmed_at)return reply({ok:false,code:"verified_session_required"},401);
  const limit=rateLimit({key:"live-edit-results:"+u.id,limit:30,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
  const p=await db.from("studio_projects").select("id").eq("id",project.data).eq("user_id",u.id).in("category",["video_tools","video_clipping"]).maybeSingle();
  if(p.error||!p.data)return reply({ok:false,code:"project_not_found"},404);
  let query=db.from("studio_video_edit_reservations").select("id,user_id,project_id,operation,target,state,estimated_micro_usd").eq("user_id",u.id).eq("project_id",project.data).eq("operation","upscale").eq("state","settled");
  if(id)query=query.eq("id",id);
  const rows=await query.order("created_at",{ascending:false}).limit(20);
  if(rows.error||!rows.data)return reply({ok:false,code:"results_unavailable"},503);
  const items=[];
  for(const r of rows.data){
   const [a,c,j]=await Promise.all([db.from("studio_video_edit_artifacts").select("reservation_id,task_id,object_path,sha256,bytes,width,height,duration_ms,mime,proof_version").eq("reservation_id",r.id).maybeSingle(),db.from("studio_video_edit_cost_receipts").select("reservation_id,task_id,actual_micro_usd,evidence,outcome").eq("reservation_id",r.id).maybeSingle(),db.from("studio_video_edit_attempts").select("reservation_id,provider_task_id,state").eq("reservation_id",r.id).maybeSingle()]);
   if(a.error||c.error||j.error)throw Error("result_read");
   try{items.push(verifiedLiveEditResult({...r,estimated_micro_usd:Number(r.estimated_micro_usd)},a.data?{...a.data,bytes:Number(a.data.bytes)}:null,c.data?{...c.data,actual_micro_usd:Number(c.data.actual_micro_usd)}:null,j.data,u.id,project.data))}catch{continue}
  }
  if(!id)return reply({ok:true,projectId:project.data,items,dispatchEnabled:false});
  const item=items.find(x=>x.id===id);if(!item)return reply({ok:false,code:"result_not_found"},404);
  const bucket=await db.storage.getBucket("studio-video-edit-results");if(bucket.error||bucket.data?.public!==false)return reply({ok:false,code:"result_unavailable"},503);
  const signed=await db.storage.from("studio-video-edit-results").createSignedUrl(item.path,60);if(signed.error||!signed.data?.signedUrl)return reply({ok:false,code:"result_unavailable"},503);
  checkedLiveEditUrl(item,u.id,project.data,signed.data.signedUrl);
  return reply({ok:true,projectId:project.data,item,url:signed.data.signedUrl,expiresIn:60,dispatchEnabled:false});
 }catch{return reply({ok:false,code:"results_unavailable"},503)}
}
