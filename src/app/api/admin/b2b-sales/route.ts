import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {validSalesUpdate} from "@/lib/b2b-sales";
import {importBusinessResearchReport} from "@/lib/b2b-sales-import";
export const runtime="nodejs",dynamic="force-dynamic";
const reply=(v:unknown,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"private, no-store"}});
async function auth(req:Request){const a=await requireAdminPermission(req,"owner");return a.ok&&a.context.source==="env-session";}
async function writable(req:Request){return await auth(req)&&process.env.VERCEL_ENV==="production"&&new URL(req.url).origin==="https://www.crelavo.com"&&req.headers.get("origin")==="https://www.crelavo.com";}
export async function GET(req:Request){
 if(!await auth(req))return reply({error:"Admin access required."},403);
 try{const db=supabaseAdmin(),r=await db.from("b2b_sales_companies").select("*",{count:"exact"}).order("updated_at",{ascending:false}).limit(500);
 if(r.error)return reply({error:"Sales workspace unavailable."},503);
 return reply({rows:r.data??[],total:r.count??null,limit:500,sendingEnabled:false});}catch{return reply({error:"Sales workspace unavailable."},503);}
}
export async function POST(req:Request){
 if(!await writable(req))return reply({error:"Owner access required."},403);
 try{const raw=await req.text();if(raw.length>512)return reply({error:"Request too large."},413);
 const input=JSON.parse(raw);if(!input||!/^\d{4}-\d{2}-\d{2}$/.test(input.day??""))return reply({error:"Select a completed report."},400);
 const result=await importBusinessResearchReport(input.day);
 if(!result.ok)return reply({error:result.error},result.status);
 return reply({added:result.added,candidates:result.candidates,sendingEnabled:false});
 }catch{return reply({error:"Import unavailable."},503);}
}
export async function PATCH(req:Request){
 if(!await writable(req))return reply({error:"Owner access required."},403);
 try{const raw=await req.text();if(raw.length>16000)return reply({error:"Request too large."},413);
 const update=validSalesUpdate(JSON.parse(raw));if(!update)return reply({error:"Invalid fields or missing sale reference."},400);
 const {key,...values}=update,db=supabaseAdmin();const existing=await db.from("b2b_sales_companies").select("stage").eq("company_key",key).maybeSingle();
 if(existing.error||!existing.data)return reply({error:"Company not found."},404);
 if(existing.data.stage==="do_not_contact"&&values.stage!=="do_not_contact")return reply({error:"Do-not-contact is locked."},409);
 const r=await db.from("b2b_sales_companies").update({...values,updated_at:new Date().toISOString()}).eq("company_key",key).eq("stage",existing.data.stage).select("*").single();
 if(r.error||!r.data)return reply({error:"Update unavailable or conflict."},409);return reply({row:r.data});
 }catch{return reply({error:"Update unavailable."},503);}
}
