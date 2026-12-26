import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {createHash} from "node:crypto";
export const runtime="nodejs",dynamic="force-dynamic";
const reply=(error:string,status:number)=>Response.json({error},{status,headers:{"Cache-Control":"private,no-store"}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export async function GET(req:Request){
 const token=bearerTokenFromRequest(req);if(!token)return reply("authentication_required",401);
 const db=supabaseAdmin(),{data,error}=await db.auth.getUser(token);
 if(error||!data.user?.email_confirmed_at)return reply("verified_user_required",401);
 const user=data.user.id,params=new URL(req.url).searchParams,project=params.get("projectId")||"",view=params.get("viewId")||"";
 if(!uuid.test(project)||!uuid.test(view))return reply("invalid_view",400);
 const row=await db.from("space_design_views").select("original_path,original_sha").eq("id",view).eq("project_id",project).eq("user_id",user).maybeSingle();
 if(row.error)return reply("view_unavailable",503);
 if(!row.data)return reply("not_found",404);
 const sha=row.data.original_sha,path="space-design-input/"+user+"/"+project+"/"+sha;
 if(!/^[a-f0-9]{64}$/.test(sha)||row.data.original_path!==path)return reply("invalid_asset",503);
 const bucket=await db.storage.getBucket("studio-final-private");
 if(bucket.error||bucket.data?.public!==false)return reply("private_storage_unavailable",503);
 const file=await db.storage.from("studio-final-private").download(path);
 if(file.error||!file.data||file.data.size>10000000)return reply("photo_unavailable",503);
 const bytes=await file.data.arrayBuffer();
 if(createHash("sha256").update(Buffer.from(bytes)).digest("hex")!==sha)return reply("integrity_failure",503);
 return new Response(bytes,{headers:{"Content-Type":"image/jpeg","Cache-Control":"private,no-store","X-Content-Type-Options":"nosniff"}});
}
