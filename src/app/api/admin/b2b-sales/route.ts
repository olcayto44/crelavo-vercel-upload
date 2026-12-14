import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {qualifyBusinessResearch,type BusinessResearchRow} from "@/lib/b2b-research";
import {offerDraft,validSalesUpdate} from "@/lib/b2b-sales";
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
 const db=supabaseAdmin(),r=await db.from("b2b_research_runs").select("research_day,sector,status,result").eq("research_day",input.day).eq("status","completed").maybeSingle();
 if(r.error||!r.data)return reply({error:"Completed report not found."},404);
 const report=r.data;
 const saved=report.result as {rows?:BusinessResearchRow[]}|null;
 if(!Array.isArray(saved?.rows))return reply({error:"No verified report."},422);
 const candidates=qualifyBusinessResearch(saved.rows,report.sector).companies;
 const rows=candidates.map(c=>({company_key:c.key,name:c.name,domain:c.domain,country:c.country,sector:report.sector,research_day:report.research_day,suggested_service:c.service,offer_draft:offerDraft(c)}));
 if(!rows.length)return reply({added:0});
 const inserted=await db.from("b2b_sales_companies").upsert(rows,{onConflict:"company_key",ignoreDuplicates:true}).select("company_key");
 if(inserted.error)return reply({error:"Import unavailable."},503);
 return reply({added:inserted.data?.length??0,candidates:rows.length,sendingEnabled:false});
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
