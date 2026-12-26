import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {buildBundleZip} from "@/lib/studio-agent/bundle-files";
import {createHash} from "node:crypto";
export const runtime="nodejs",dynamic="force-dynamic";
const reply=(error:string,status:number)=>Response.json({error},{status,headers:{"Cache-Control":"private,no-store"}});
const ext:Record<string,string>={generate:"jpg",hd:"jpg","2k":"jpg","4k":"jpg",presentation:"pdf",transition:"mp4",animation:"mp4"};
export async function POST(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply("invalid_origin",403);
 const token=bearerTokenFromRequest(req);if(!token)return reply("authentication_required",401);
 const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
 if(auth.error||!user?.email_confirmed_at)return reply("verified_user_required",401);
 const length=Number(req.headers.get("content-length"));if(!Number.isSafeInteger(length)||length<1||length>2048)return reply("invalid_body",413);
 let body;try{body=await req.json()}catch{return reply("invalid_body",400)}
 const ids:unknown=body?.jobs;if(!Array.isArray(ids)||!ids.length||ids.length>24||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)))return reply("invalid_jobs",400);
 const {data,error}=await db.from("space_design_jobs").select("id,action,state,credits,quality_approved,artifact_sha,artifact_path").eq("user_id",user.id).in("id",ids);
 if(error)return reply("delivery_unavailable",503);
 if(!data||data.length!==ids.length||data.some(j=>j.state!=="captured"||j.quality_approved!==true||!Number.isSafeInteger(j.credits)||j.credits<=0||!Object.prototype.hasOwnProperty.call(ext,j.action)||!/^[a-f0-9]{64}$/.test(j.artifact_sha||"")||j.artifact_path!=="space-design/"+user.id+"/"+j.id+"/"+j.artifact_sha))return reply("delivery_not_settled",409);
 const bucket=await db.storage.getBucket("studio-final-private");if(bucket.error||bucket.data?.public!==false)return reply("private_storage_unavailable",503);
 const files:{name:string;bytes:Buffer}[]=[];let total=0;
 for(const j of data){const f=await db.storage.from("studio-final-private").download(j.artifact_path);if(f.error||!f.data)return reply("download_unavailable",503);total+=f.data.size;if(total>4000000)return reply("bundle_too_large_download_individually",413);const bytes=Buffer.from(await f.data.arrayBuffer());if(createHash("sha256").update(bytes).digest("hex")!==j.artifact_sha)return reply("artifact_integrity_failed",409);files.push({name:j.action+"-"+j.id+"."+ext[j.action],bytes})}
 try{const zip=buildBundleZip(files);return new Response(new Uint8Array(zip),{headers:{"Content-Type":"application/zip","Content-Disposition":"attachment; filename=crelavo-space-project.zip","Cache-Control":"private,no-store","X-Content-Type-Options":"nosniff"}})}catch{return reply("bundle_unavailable",503)}
}
