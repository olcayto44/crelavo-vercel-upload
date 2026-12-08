import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit,rateLimitResponse} from "@/lib/security";
import {verifiedSpecialDelivery,checkedSpecialDeliveryUrl,specialDeliveryBucket,type SpecialDeliveryMeta} from "@/lib/studio-special-live-delivery";
import {z} from "zod";
export const runtime="nodejs",dynamic="force-dynamic";
const origin="https://www.crelavo.com",dbOrigin="https://yahegfagwxvixjnybkaw.supabase.co",uuid=z.string().uuid();
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
export async function GET(req:Request){
 if(process.env.VERCEL_ENV!=="production"||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!==dbOrigin||new URL(req.url).origin!==origin)return reply({ok:false},503);
 const token=bearerTokenFromRequest(req);if(!token)return reply({ok:false},401);
 const q=new URL(req.url).searchParams,project=uuid.safeParse(q.get("project")),id=q.get("id");
 if(!project.success||id!==null&&!uuid.safeParse(id).success)return reply({ok:false},400);
 try{
  const db=supabaseAdmin(),auth=await db.auth.getUser(token),u=auth.data.user;
  if(auth.error||!u?.id||!u.email_confirmed_at)return reply({ok:false},401);
  const l=rateLimit({key:"special-edit-delivery:"+u.id,limit:30,windowMs:60000});if(!l.allowed)return rateLimitResponse(l.resetAt);
  const p=await db.from("studio_projects").select("id").eq("id",project.data).eq("user_id",u.id).in("category",["video_tools","video_clipping"]).neq("status","archived").maybeSingle();
  if(p.error||!p.data)return reply({ok:false},404);
  let query=db.from("studio_video_edit_reservations").select("id,user_id,project_id,asset_id,operation,state,source_sha256,estimated_micro_usd").eq("user_id",u.id).eq("project_id",project.data).eq("state","settled").in("operation",["enhance","background","object","subtitles"]);
  if(id)query=query.eq("id",id);
  const rows=await query.order("created_at",{ascending:false}).limit(20);
  if(rows.error)return reply({ok:false},503);
  const items:SpecialDeliveryMeta[]=[];
  for(const r of rows.data??[]){
   const [a,p,c,j,v]=await Promise.all([
    db.from("studio_video_edit_artifacts").select("reservation_id,task_id,object_path,sha256,bytes,width,height,duration_ms,mime,proof_version").eq("reservation_id",r.id).maybeSingle(),
    db.from("studio_video_edit_proofs").select("asset_id,user_id,project_id,sha256,width,height,duration_ms,proof_version").eq("asset_id",r.asset_id).eq("user_id",u.id).eq("project_id",project.data).maybeSingle(),
    db.from("studio_video_edit_cost_receipts").select("reservation_id,task_id,actual_micro_usd,evidence,outcome").eq("reservation_id",r.id).maybeSingle(),
    db.from("studio_video_edit_attempts").select("reservation_id,provider_task_id,state").eq("reservation_id",r.id).maybeSingle(),
    db.from("studio_video_edit_delivery_reviews").select("*").eq("reservation_id",r.id).maybeSingle()
   ]);
   if([a,p,c,j,v].some(x=>x.error))return reply({ok:false},503);
   try{items.push(verifiedSpecialDelivery({...r,estimated_micro_usd:Number(r.estimated_micro_usd)},a.data?{...a.data,bytes:Number(a.data.bytes)}:null,p.data,c.data?{...c.data,actual_micro_usd:Number(c.data.actual_micro_usd)}:null,j.data,v.data,u.id,project.data))}catch{continue}
  }
  if(!id)return reply({ok:true,projectId:project.data,items});
  const item=items.find(x=>x.id===id);if(!item)return reply({ok:false},404);
  const b=await db.storage.getBucket(specialDeliveryBucket);if(b.error||b.data?.public!==false)return reply({ok:false},503);
  const store=db.storage.from(specialDeliveryBucket),name=item.path.split("/").at(-1)!;
  const list=await store.list(u.id+"/"+project.data,{search:name,limit:10});
  const objects=list.data?.filter(x=>x.name===name);
  if(list.error||objects?.length!==1||Number(objects[0].metadata?.size)!==item.bytes||objects[0].metadata?.mimetype!==item.mime)return reply({ok:false},409);
  const signed=await store.createSignedUrl(item.path,60);
  if(signed.error||!signed.data?.signedUrl)return reply({ok:false},503);
  checkedSpecialDeliveryUrl(item,u.id,project.data,signed.data.signedUrl);
  return reply({ok:true,projectId:project.data,item,url:signed.data.signedUrl,expiresIn:60});
 }catch{return reply({ok:false},503)}
}
