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
 try{const db=supabaseAdmin(),[r,n]=await Promise.all([db.from("b2b_ai_analysis").select("status,result,provider_model,input_tokens,output_tokens").eq("company_key",key).maybeSingle(),db.from("b2b_ai_analysis").select("slot",{count:"exact",head:true}).eq("research_day",researchDay())]);if(r.error||n.error||n.count===null)return reply({error:"Analiz bilgisi alınamadı."},503);return reply({analysis:r.data,dailyRemaining:Math.max(0,dailyAnalysisLimit-n.count)});}catch{return reply({error:"Analiz bilgisi alınamadı."},503);}
}
export async function POST(req:Request){
 if(!await auth(req)||process.env.VERCEL_ENV!=="production"||new URL(req.url).origin!=="https://www.crelavo.com"||req.headers.get("origin")!=="https://www.crelavo.com")return reply({error:"Yönetici yetkisi gerekli."},403);
 try{
 const raw=await req.text();if(raw.length>1024)return reply({error:"İstek çok büyük."},413);const b=JSON.parse(raw);
 if(!b||b.confirmProviderCost!==true||!validKey(b.company))return reply({error:"Ücretli analiz onayı gerekli."},400);
 const apiKey=optionalProviderEnv("openai");if(!apiKey)return reply({error:"OpenAI bağlantısı tanımlı değil."},503);
 const db=supabaseAdmin(),c=await db.from("b2b_sales_companies").select("name,domain,country,sector,suggested_service,stage").eq("company_key",b.company).maybeSingle();
 if(c.error||!c.data)return reply({error:"Firma bulunamadı."},404);
 if(c.data.stage==="do_not_contact")return reply({error:"Firma iletişime kapalı."},409);
 const day=researchDay();let reserved=false;
 for(let slot=1;slot<=dailyAnalysisLimit;slot++){
 const r=await db.from("b2b_ai_analysis").insert({company_key:b.company,research_day:day,slot,status:"reserved"});
 if(!r.error){reserved=true;break;}if(r.error.code!=="23505")return reply({error:"Analiz kayıt sistemi kullanılamıyor."},503);
 const existing=await db.from("b2b_ai_analysis").select("status").eq("company_key",b.company).maybeSingle();
 if(existing.error)return reply({error:"Analiz kayıt sistemi kullanılamıyor."},503);
 if(existing.data)return reply({error:"Bu firma için analiz kaydı mevcut. Durumu yenileyin."},409);
 }
 if(!reserved)return reply({error:"Günlük analiz sınırına ulaşıldı."},429);
 try{
 const response=await fetch("https://api.openai.com/v1/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({model:analysisModel,messages:analysisPrompt(c.data),response_format:{type:"json_object"},max_tokens:900,temperature:0.2}),signal:AbortSignal.timeout(30000)});
 if(!response.ok){console.warn("b2b_ai_provider_status",response.status);throw Error("Provider unavailable");}const j=await response.json();if(typeof j.choices?.[0]?.message?.content!=="string")throw Error("Missing result");
 if(j.choices[0].finish_reason!=="stop"){console.warn("b2b_ai_incomplete_response");throw Error("Incomplete result");}
 const result=parseB2bAnalysis(JSON.parse(j.choices[0].message.content)),tokens=(x:unknown)=>typeof x==="number"&&Number.isInteger(x)&&x>=0?x:null;
 const entry={status:"completed",result,provider_model:analysisModel,input_tokens:tokens(j.usage?.prompt_tokens),output_tokens:tokens(j.usage?.completion_tokens),updated_at:new Date().toISOString()};
 const saved=await db.from("b2b_ai_analysis").update(entry).eq("company_key",b.company).eq("status","reserved").select("company_key").single();
 if(saved.error||!saved.data)return reply({error:"Analiz üretildi ancak kayıt doğrulanamadı. Yeniden göndermeyin."},503);
 return reply({analysis:entry});
 }catch(e){console.warn("b2b_ai_analysis_failed",e instanceof Error?e.name:"UnknownError");await db.from("b2b_ai_analysis").update({status:"failed",updated_at:new Date().toISOString()}).eq("company_key",b.company).eq("status","reserved");return reply({error:"Analiz başarısız oldu. Çift ücretlendirmeyi önlemek için kayıt korundu."},502);}
 }catch{return reply({error:"Analiz bilgisi alınamadı."},503);}
}
