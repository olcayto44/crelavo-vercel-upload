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
 if(!await auth(req))return reply({error:"Admin access required."},403);
 const key=new URL(req.url).searchParams.get("company");if(!validKey(key))return reply({error:"Invalid company."},400);
 try{const db=supabaseAdmin(),[r,n]=await Promise.all([db.from("b2b_ai_analysis").select("status,result,provider_model,input_tokens,output_tokens").eq("company_key",key).maybeSingle(),db.from("b2b_ai_analysis").select("slot",{count:"exact",head:true}).eq("research_day",researchDay())]);if(r.error||n.error||n.count===null)return reply({error:"Analysis unavailable."},503);return reply({analysis:r.data,dailyRemaining:Math.max(0,dailyAnalysisLimit-n.count)});}catch{return reply({error:"Analysis unavailable."},503);}
}
export async function POST(req:Request){
 if(!await auth(req)||process.env.VERCEL_ENV!=="production"||new URL(req.url).origin!=="https://www.crelavo.com"||req.headers.get("origin")!=="https://www.crelavo.com")return reply({error:"Owner access required."},403);
 try{
 const raw=await req.text();if(raw.length>1024)return reply({error:"Request too large."},413);const b=JSON.parse(raw);
 if(!b||b.confirmProviderCost!==true||!validKey(b.company))return reply({error:"Explicit cost approval required."},400);
 const apiKey=optionalProviderEnv("openai");if(!apiKey)return reply({error:"OpenAI is not configured."},503);
 const db=supabaseAdmin(),c=await db.from("b2b_sales_companies").select("name,domain,country,sector,suggested_service,stage").eq("company_key",b.company).maybeSingle();
 if(c.error||!c.data)return reply({error:"Company not found."},404);
 if(c.data.stage==="do_not_contact")return reply({error:"Company is blocked."},409);
 const day=researchDay();let reserved=false;
 for(let slot=1;slot<=dailyAnalysisLimit;slot++){
 const r=await db.from("b2b_ai_analysis").insert({company_key:b.company,research_day:day,slot,status:"reserved"});
 if(!r.error){reserved=true;break;}if(r.error.code!=="23505")return reply({error:"Analysis storage unavailable."},503);
 const existing=await db.from("b2b_ai_analysis").select("status").eq("company_key",b.company).maybeSingle();
 if(existing.error)return reply({error:"Analysis storage unavailable."},503);
 if(existing.data)return reply({error:"An analysis was already reserved for this company; refresh."},409);
 }
 if(!reserved)return reply({error:"Daily analysis limit reached."},429);
 try{
 const response=await fetch("https://api.openai.com/v1/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({model:analysisModel,messages:analysisPrompt(c.data),response_format:{type:"json_object"},max_tokens:900,temperature:0.2}),signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error("Provider unavailable");const j=await response.json();if(typeof j.choices?.[0]?.message?.content!=="string")throw Error("Missing result");
 const result=parseB2bAnalysis(JSON.parse(j.choices[0].message.content)),tokens=(x:unknown)=>typeof x==="number"&&Number.isInteger(x)&&x>=0?x:null;
 const entry={status:"completed",result,provider_model:analysisModel,input_tokens:tokens(j.usage?.prompt_tokens),output_tokens:tokens(j.usage?.completion_tokens),updated_at:new Date().toISOString()};
 const saved=await db.from("b2b_ai_analysis").update(entry).eq("company_key",b.company).eq("status","reserved").select("company_key").single();
 if(saved.error||!saved.data)return reply({error:"Provider completed; storage not confirmed. No retry."},503);
 return reply({analysis:entry});
 }catch{await db.from("b2b_ai_analysis").update({status:"failed",updated_at:new Date().toISOString()}).eq("company_key",b.company).eq("status","reserved");return reply({error:"Analysis failed; reservation retained to avoid duplicate charges."},502);}
 }catch{return reply({error:"Analysis unavailable."},503);}
}
