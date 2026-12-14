import {supabaseAdmin} from "@/lib/supabase";
import {qualifyBusinessResearch,type BusinessResearchRow} from "@/lib/b2b-research";
import {offerDraft} from "@/lib/b2b-sales";
export async function importBusinessResearchReport(day:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return {ok:false as const,status:400,error:"Select a completed report."};
 const db=supabaseAdmin(),r=await db.from("b2b_research_runs").select("research_day,sector,status,result").eq("research_day",day).eq("status","completed").maybeSingle();
 if(r.error)return {ok:false as const,status:503,error:"Report lookup unavailable."};
 if(!r.data)return {ok:false as const,status:404,error:"Completed report not found."};
 const report=r.data,saved=report.result as {rows?:BusinessResearchRow[]}|null;
 if(!Array.isArray(saved?.rows))return {ok:false as const,status:422,error:"No verified report."};
 const candidates=qualifyBusinessResearch(saved.rows,report.sector).companies;
 const rows=candidates.map(c=>({company_key:c.key,name:c.name,domain:c.domain,country:c.country,sector:report.sector,research_day:report.research_day,suggested_service:c.service,offer_draft:offerDraft(c)}));
 if(!rows.length)return {ok:true as const,added:0,candidates:0};
 const inserted=await db.from("b2b_sales_companies").upsert(rows,{onConflict:"company_key",ignoreDuplicates:true}).select("company_key");
 if(inserted.error)return {ok:false as const,status:503,error:"Import unavailable."};
 return {ok:true as const,added:inserted.data?.length??0,candidates:rows.length};
}
