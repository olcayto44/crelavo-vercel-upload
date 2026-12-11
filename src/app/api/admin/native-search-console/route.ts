import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {gscKey} from "@/lib/native-gsc-report";
export const runtime="nodejs",dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){
 if(process.env.VERCEL_ENV!=="production"||new URL(req.url).origin!=="https://www.crelavo.com")return reply({error:"Production owner session required."},403);
 const access=await requireAdminPermission(req,"owner");if(!access.ok)return access.response;
 if(access.context.source!=="env-session")return reply({error:"Owner browser session required."},403);
 try{
 const r=await supabaseAdmin().from("platform_configs").select("value").eq("key",gscKey).maybeSingle();
 if(r.error)return reply({error:"Saved report unavailable."},503);
 return reply({ok:true,found:!!r.data,report:r.data?.value??null});
 }catch{return reply({error:"Saved report unavailable."},503);}
}
