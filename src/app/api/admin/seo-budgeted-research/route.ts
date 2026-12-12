import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {batchKey} from "@/lib/seo-budgeted-research";
export const runtime="nodejs",dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){
 if(process.env.VERCEL_ENV!=="production"||new URL(req.url).origin!=="https://www.crelavo.com")return reply({error:"Production owner session required."},403);
 const access=await requireAdminPermission(req,"owner");if(!access.ok)return access.response;if(access.context.source!=="env-session")return reply({error:"Owner browser session required."},403);
 try{const r=await supabaseAdmin().from("platform_configs").select("key,value").like("key",batchKey+":%").limit(100);if(r.error)return reply({error:"Research unavailable."},503);
 return reply({ok:true,summary:r.data?.find(x=>x.key===batchKey+":dispatch")?.value??null,rows:r.data?.filter(x=>x.key!==batchKey+":dispatch").map(x=>x.value)??[]});}catch{return reply({error:"Research unavailable."},503)}
}
