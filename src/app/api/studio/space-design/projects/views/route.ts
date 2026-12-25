import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {createHash} from "node:crypto";
import sharp from "sharp";
export const runtime="nodejs",dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private,no-store"}});
export async function POST(req:Request){
 const token=bearerTokenFromRequest(req);if(!token)return reply({error:"authentication_required"},401);
 const db=supabaseAdmin(),{data,error}=await db.auth.getUser(token);
 if(error||!data.user?.email_confirmed_at)return reply({error:"verified_user_required"},401);
 const user=data.user.id;
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({error:"invalid_origin"},403);
 const length=Number(req.headers.get("content-length"));if(!Number.isSafeInteger(length)||length<1||length>3500000)return reply({error:"upload_size"},413);
 let form:FormData;try{form=await req.formData()}catch{return reply({error:"invalid_upload"},400)}
 const project=form.get("projectId"),label=form.get("label"),file=form.get("photo");
 if(typeof project!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(project)||typeof label!=="string"||!label.trim()||label.length>120||/[\u0000-\u001f\u007f]/.test(label)||!(file instanceof File)||file.size<16||file.size>3000000)return reply({error:"invalid_view"},400);
 const owned=await db.from("space_design_projects").select("id").eq("id",project).eq("user_id",user).maybeSingle();
 if(owned.error)return reply({error:"project_unavailable"},503);
 if(!owned.data)return reply({error:"not_found"},404);
 let bytes:Buffer;try{
 const input=sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:24000000,failOn:"error"});
 const meta=await input.metadata();
 if(!["jpeg","png","webp"].includes(meta.format||"")||(meta.pages||1)>1)throw Error("format");
 bytes=await input.rotate().resize({width:2400,height:2400,fit:"inside",withoutEnlargement:true}).flatten({background:"#ffffff"}).jpeg({quality:94}).toBuffer();
 }catch{return reply({error:"invalid_image"},422)}
 const sha=createHash("sha256").update(bytes).digest("hex"),path="space-design-input/"+user+"/"+project+"/"+sha;
 const bucket=await db.storage.getBucket("studio-final-private");
 if(bucket.error||bucket.data?.public!==false)return reply({error:"private_storage_unavailable"},503);
 const storage=db.storage.from("studio-final-private");
 const upload=await storage.upload(path,bytes,{contentType:"image/jpeg",upsert:false,cacheControl:"0"});
 if(upload.error){
 const existing=await storage.download(path);
 if(existing.error||!existing.data||createHash("sha256").update(Buffer.from(await existing.data.arrayBuffer())).digest("hex")!==sha)return reply({error:"upload_unavailable"},503);
 }
 const registered=await db.rpc("space_design_register_view",{p_user:user,p_project:project,p_label:label.trim(),p_sha:sha});
 if(registered.error)return reply({error:"registration_unavailable"},503);
 return reply({view:registered.data},201);
}
