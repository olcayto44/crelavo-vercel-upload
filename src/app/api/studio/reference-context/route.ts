import {z} from "zod";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit,rateLimitResponse} from "@/lib/security";
export const runtime="nodejs";export const dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
const uuid=z.string().uuid(),kinds=["character","product","location","wardrobe","voice","style","reference"];
export async function GET(req:Request){
 try{
  if(process.env.VERCEL_ENV!=="production"||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!=="https://yahegfagwxvixjnybkaw.supabase.co"||process.env.STUDIO_AGENT_ISOLATED_PREVIEW==="true")return reply({ok:false,code:"reference_unavailable"},503);
  const token=bearerTokenFromRequest(req);if(!token)return reply({ok:false,code:"sign_in"},401);
  const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
  if(auth.error||!user?.email_confirmed_at)return reply({ok:false,code:"verified_account_required"},403);
  const limit=rateLimit({key:"studio-reference:"+user.id,limit:30,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
  const id=uuid.safeParse(new URL(req.url).searchParams.get("id"));if(!id.success)return reply({ok:false,code:"invalid_reference"},400);
  const a=await db.from("studio_assets").select("id,project_id,label,kind,bucket_id,object_path,content_type,byte_size,metadata").eq("id",id.data).eq("user_id",user.id).eq("kind","reference").eq("bucket_id","studio-private").maybeSingle();
  if(a.error)return reply({ok:false,code:"reference_unavailable"},503);if(!a.data)return reply({ok:false,code:"reference_not_found"},404);
  const row=a.data,meta=row.metadata??{},kind=meta.referenceKind,mime=String(row.content_type??""),bytes=Number(row.byte_size),prefix=user.id+"/"+row.project_id+"/";
  if(!uuid.safeParse(row.project_id).success||!kinds.includes(kind)||meta.permission!==true||!Number.isSafeInteger(bytes)||bytes<1||bytes>25000000||! /^(image\/(png|jpeg|webp|gif)|video\/(mp4|webm|quicktime)|audio\/(mpeg|mp4|wav|ogg|webm))$/.test(mime)||kind==="voice"&&!mime.startsWith("audio/")||kind==="character"&&!/^(image|video)\//.test(mime)||typeof row.object_path!=="string"||!row.object_path.startsWith(prefix))return reply({ok:false,code:"reference_not_eligible"},409);
  const filename=row.object_path.slice(prefix.length);if(!/^[0-9a-f-]{36}\.(png|jpg|webp|gif|mp4|webm|mov|mp3|m4a|wav|ogg)$/i.test(filename))return reply({ok:false,code:"reference_path_invalid"},409);
  const [p,bucket]=await Promise.all([db.from("studio_projects").select("id").eq("id",row.project_id).eq("user_id",user.id).eq("category","elements").maybeSingle(),db.storage.getBucket("studio-private")]);
  if(p.error||bucket.error)return reply({ok:false,code:"reference_unavailable"},503);
  if(!p.data||bucket.data?.public!==false)return reply({ok:false,code:"reference_not_eligible"},409);
  const listed=await db.storage.from("studio-private").list(prefix.slice(0,-1),{search:filename,limit:2});
  const object=listed.data?.find(v=>v.name===filename);
  if(listed.error||!object||Number(object.metadata?.size)!==bytes||object.metadata?.mimetype!==mime)return reply({ok:false,code:"reference_storage_unconfirmed"},409);
  // This is evidence of private storage and user-declared usage permission,
  // not verified bytes, identity training, a provider URL or dispatch authority.
  return reply({ok:true,reference:{id:row.id,kind,label:String(row.label??"Reference").slice(0,100),description:String(meta.description??"").slice(0,500),mime,bytes,storageConfirmed:true},providerAttached:false,spend:false});
 }catch{return reply({ok:false,code:"reference_unavailable"},503)}
}
