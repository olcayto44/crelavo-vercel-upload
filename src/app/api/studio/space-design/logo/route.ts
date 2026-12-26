import {supabaseAdmin,bearerTokenFromRequest} from "@/lib/supabase";
import {createHash} from "node:crypto";
import sharp from "sharp";
export const runtime="nodejs";
export async function POST(req:Request){
 const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private,no-store"}});
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({error:"origin_denied"},403);
 const token=bearerTokenFromRequest(req);if(!token)return reply({error:"unauthorized"},401);
 const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
 if(auth.error||!user?.email_confirmed_at)return reply({error:"unauthorized"},401);
 const length=Number(req.headers.get("content-length"));if(!Number.isSafeInteger(length)||length<1||length>2200000)return reply({error:"invalid_length"},413);
 try{
 const form=await req.formData(),file=form.get("logo");
 if(!(file instanceof File)||file.size<1||file.size>2000000)return reply({error:"invalid_logo"},400);
 const input=sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:16000000});
 const info=await input.metadata();if(!["jpeg","png","webp"].includes(info.format||"")||(info.pages||1)!==1)return reply({error:"invalid_format"},400);
 const bytes=await input.rotate().resize(1000,1000,{fit:"inside",withoutEnlargement:true}).png().toBuffer();
 if(bytes.length>2000000)return reply({error:"logo_too_large"},413);
 const sha=createHash("sha256").update(bytes).digest("hex"),path="space-design-logo/"+user.id+"/"+sha;
 const bucket=await db.storage.getBucket("studio-final-private");if(bucket.error||bucket.data?.public!==false)return reply({error:"private_storage_required"},503);
 const storage=db.storage.from("studio-final-private");
 const saved=await storage.upload(path,bytes,{contentType:"image/png",upsert:false});
 if(saved.error){const existing=await storage.download(path);if(existing.error||!existing.data||existing.data.size!==bytes.length||createHash("sha256").update(Buffer.from(await existing.data.arrayBuffer())).digest("hex")!==sha)return reply({error:"logo_unavailable"},503);}
 return reply({logoId:sha},201);
 }catch{return reply({error:"logo_processing_failed"},400);}
}
// Private content-addressed upload; production activation requires upload quota and retention policy.
