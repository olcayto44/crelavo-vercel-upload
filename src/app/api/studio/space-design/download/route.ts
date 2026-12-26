import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
export const runtime="nodejs",dynamic="force-dynamic";
const reply=(body:unknown,status:number)=>Response.json(body,{status,headers:{"Cache-Control":"private,no-store","Referrer-Policy":"no-referrer"}});
export async function GET(req:Request){
 const token=bearerTokenFromRequest(req);
 if(!token)return reply({error:"authentication_required"},401);
 const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
 if(auth.error||!user||!user.email_confirmed_at)return reply({error:"verified_user_required"},401);
 const id=new URL(req.url).searchParams.get("job")||"";
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return reply({error:"invalid_job"},400);
 const {data:j,error}=await db.from("space_design_jobs").select("id,user_id,action,state,credits,quality_approved,artifact_sha,artifact_path").eq("id",id).eq("user_id",user.id).maybeSingle();
 if(error)return reply({error:"delivery_unavailable"},503);
 if(!j)return reply({error:"not_found"},404);
 if(j.state!=="captured"||j.quality_approved!==true||!Number.isSafeInteger(j.credits)||j.credits<=0||!/^[a-f0-9]{64}$/.test(j.artifact_sha||"")||j.artifact_path!=="space-design/"+user.id+"/"+id+"/"+j.artifact_sha)return reply({error:"delivery_not_settled"},409);
 const ext:Record<string,string>={generate:"jpg",hd:"jpg","2k":"jpg","4k":"jpg",presentation:"pdf",transition:"mp4",animation:"mp4"};
 if(!Object.prototype.hasOwnProperty.call(ext,j.action))return reply({error:"invalid_artifact"},409);
 const bucket=await db.storage.getBucket("studio-final-private");
 if(bucket.error||!bucket.data||bucket.data.public!==false)return reply({error:"private_storage_unavailable"},503);
 const signed=await db.storage.from("studio-final-private").createSignedUrl(j.artifact_path,60,{download:"crelavo-space-"+j.action+"."+ext[j.action]});
 if(signed.error||!signed.data?.signedUrl)return reply({error:"download_unavailable"},503);
 return reply({url:signed.data.signedUrl,expiresIn:60},200);
}
