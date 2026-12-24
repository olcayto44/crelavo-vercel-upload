import {researchDay} from "@/lib/b2b-calendar";
import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {b2bMarkets,b2bSectors} from "@/lib/b2b-research";
import {salesStages,validSalesUpdate} from "@/lib/b2b-sales";
import {importBusinessResearchReport} from "@/lib/b2b-sales-import";
export const runtime="nodejs",dynamic="force-dynamic";
const reply=(v:unknown,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"private, no-store"}});
async function auth(req:Request){const a=await requireAdminPermission(req,"owner");return a.ok&&a.context.source==="env-session";}
async function writable(req:Request){return await auth(req)&&process.env.VERCEL_ENV==="production"&&new URL(req.url).origin==="https://www.crelavo.com"&&req.headers.get("origin")==="https://www.crelavo.com";}
export async function GET(req:Request){
 if(!await auth(req))return reply({error:"Admin access required."},403);
 try{const db=supabaseAdmin(),p=new URL(req.url).searchParams;
 if(p.get("view")==="analysis-day"){
 const day=researchDay(),start=new Date(day+"T00:00:00+03:00");
 const counts=await Promise.all(["completed","failed"].map(status=>db.from("b2b_ai_analysis").select("company_key",{count:"exact",head:true}).eq("status",status).gte("updated_at",start.toISOString()).lt("updated_at",new Date(start.getTime()+86400000).toISOString())));
 if(counts.some(c=>c.error||c.count==null))return reply({error:"Analiz sayıları alınamadı."},503);
 return reply({day,completed:counts[0].count,failed:counts[1].count});
 }
 if(p.get("view")==="conversion"){const r=await db.rpc("b2b_conversion_summary");return r.error||!r.data?.[0]?reply({error:"Rapor alınamadı."},503):reply(r.data[0]);}
 if(p.get("view")==="verified"){const r=await db.rpc("b2b_verified_sales");return r.error?reply({error:"Satışlar alınamadı."},503):reply({sales:r.data});}
 if(p.get("view")==="summary"){
 const [all,won,drafts]=await Promise.all([db.from("b2b_sales_companies").select("company_key",{count:"exact",head:true}),db.from("b2b_sales_companies").select("company_key",{count:"exact",head:true}).eq("stage","won_reported"),db.from("b2b_sales_companies").select("company_key",{count:"exact",head:true}).neq("offer_draft","").neq("stage","do_not_contact")]);
 if(all.error||won.error||drafts.error)return reply({error:"Satış özeti alınamadı."},503);
 return reply({total:all.count,won:won.count,drafts:drafts.count});
 }
 if(p.has("page")){
 const page=Number(p.get("page")),country=p.get("country")??"",sector=p.get("sector")??"",day=p.get("day")??"",stage=p.get("stage")??"",view=p.get("view")??"companies",search=(p.get("q")??"").trim();
 if(!Number.isSafeInteger(page)||page<1||page>100000||search.length>100||(country&&!b2bMarkets.some(x=>x.id===country))||(sector&&!b2bSectors.some(x=>x.id===sector))||(day&&!/^\d{4}-\d{2}-\d{2}$/.test(day))||(stage&&!salesStages.some(x=>x.id===stage))||!["companies","drafts","pipeline"].includes(view))return reply({error:"Geçersiz filtre."},400);
 let q=db.from("b2b_sales_companies").select("*",{count:"exact"});
 if(country)q=q.eq("country",country);if(sector)q=q.eq("sector",sector);if(day)q=q.eq("research_day",day);if(stage)q=q.eq("stage",stage);
 if(view==="drafts")q=q.neq("offer_draft","").neq("stage","do_not_contact");
 if(view==="pipeline")q=q.in("stage",["inquiry","quote","negotiation","won_reported","lost"]);
 // Escape PostgREST filter syntax; search treats user text as literal rather than query operators.
 const clean=search.replace(/[^\p{L}\p{N}\s.\-]/gu," ").trim();
 if(clean)q=q.or("name.ilike.*"+clean+"*,domain.ilike.*"+clean+"*");
 const r=await q.order("updated_at",{ascending:false}).order("company_key",{ascending:true}).range((page-1)*25,page*25-1);
 if(r.error)return reply({error:"Firma listesi alınamadı."},503);
 return reply({rows:r.data??[],total:r.count??null,page,pageSize:25,sendingEnabled:false});
 }
 const r=await db.from("b2b_sales_companies").select("*",{count:"exact"}).order("updated_at",{ascending:false}).limit(500);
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
