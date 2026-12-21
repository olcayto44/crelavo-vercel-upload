import {analyzeCompany} from "@/lib/b2b-run-analysis";
import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {optionalProviderEnv} from "@/lib/providers/env";
import {researchDay} from "@/lib/b2b-scheduled-research";
import {analysisModel,dailyAnalysisLimit,analysisPrompt,parseB2bAnalysis} from "@/lib/b2b-ai-analysis";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=45;
const reply=(v:unknown,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"private, no-store"}});
async function auth(req:Request){const a=await requireAdminPermission(req,"owner");return a.ok&&a.context.source==="env-session";}
function validKey(v:unknown):v is string{return typeof v==="string"&&v.length>0&&v.length<=300;}
export async function GET(req:Request){
 if(!await auth(req))return reply({error:"Yönetici girişi gerekli."},403);
 const key=new URL(req.url).searchParams.get("company");if(!validKey(key))return reply({error:"Geçersiz firma."},400);
 try{const db=supabaseAdmin(),[r,n,h,c]=await Promise.all([db.from("b2b_ai_analysis").select("status,result,provider_model,input_tokens,output_tokens").eq("company_key",key).maybeSingle(),db.from("b2b_ai_analysis").select("slot",{count:"exact",head:true}).eq("research_day",researchDay()),db.from("b2b_ai_retry_history").select("slot",{count:"exact",head:true}).eq("research_day",researchDay()),db.from("b2b_ai_retry_history").select("slot",{count:"exact",head:true}).eq("company_key",key)]);if(r.error||n.error||h.error||c.error||n.count===null||h.count===null||c.count===null)return reply({error:"Analiz bilgisi alınamadı."},503);return reply({analysis:r.data,retryAllowed:r.data?.status==="failed"&&c.count===0,dailyRemaining:Math.max(0,dailyAnalysisLimit-n.count-h.count)});}catch{return reply({error:"Analiz bilgisi alınamadı."},503);}
}
export async function POST(req:Request){
 if(!await auth(req)||process.env.VERCEL_ENV!=="production"||new URL(req.url).origin!=="https://www.crelavo.com"||req.headers.get("origin")!=="https://www.crelavo.com")return reply({error:"Yönetici yetkisi gerekli."},403);
 try{
 const raw=await req.text();if(raw.length>1024)return reply({error:"İstek çok büyük."},413);const b=JSON.parse(raw);
 if(!b||b.confirmProviderCost!==true||!validKey(b.company))return reply({error:"Ücretli analiz onayı gerekli."},400);
 return await analyzeCompany(b);
 }catch{return reply({error:"Analiz bilgisi alınamadı."},503);}
}
