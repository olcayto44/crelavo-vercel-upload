import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {optionalProviderEnv} from "@/lib/providers/env";
import {researchDay} from "@/lib/b2b-scheduled-research";
import {analysisModel,dailyAnalysisLimit,analysisPrompt,parseB2bAnalysis} from "@/lib/b2b-ai-analysis";

const reply=(v:unknown,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"private, no-store"}});
export async function analyzeCompany(b:{company:string;retry?:boolean}){
 const apiKey=optionalProviderEnv("openai");if(!apiKey)return reply({error:"OpenAI bağlantısı tanımlı değil."},503);
 const db=supabaseAdmin(),c=await db.from("b2b_sales_companies").select("name,domain,country,sector,suggested_service,stage").eq("company_key",b.company).maybeSingle();
 if(c.error||!c.data)return reply({error:"Firma bulunamadı."},404);
 if(c.data.stage==="do_not_contact")return reply({error:"Firma iletişime kapalı."},409);
 const reservation=await db.rpc("reserve_b2b_analysis",{p_company:b.company,p_day:researchDay(),p_retry:b.retry===true});
 if(reservation.error)return reply({error:"Analiz kayıt sistemi kullanılamıyor."},503);
 if(reservation.data!=="reserved")return reply({error:reservation.data==="daily_limit"?"Günlük analiz sınırına ulaşıldı.":reservation.data==="retry_limit"?"Bu firma için tekrar deneme hakkı kullanıldı.":"Firma analizi mevcut veya firma iletişime kapalı."},reservation.data==="daily_limit"?429:409);
 try{
 const response=await fetch("https://api.openai.com/v1/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({model:analysisModel,messages:analysisPrompt(c.data),response_format:{type:"json_object"},max_tokens:900,temperature:0.2}),signal:AbortSignal.timeout(30000)});
 if(!response.ok){console.warn("b2b_ai_provider_status",response.status);throw Error("Provider unavailable");}const j=await response.json();if(typeof j.choices?.[0]?.message?.content!=="string")throw Error("Missing result");
 if(j.choices[0].finish_reason!=="stop"){console.warn("b2b_ai_incomplete_response");throw Error("Incomplete result");}
 const result=parseB2bAnalysis(JSON.parse(j.choices[0].message.content)),tokens=(x:unknown)=>typeof x==="number"&&Number.isInteger(x)&&x>=0?x:null;
 const entry={status:"completed",result,provider_model:analysisModel,input_tokens:tokens(j.usage?.prompt_tokens),output_tokens:tokens(j.usage?.completion_tokens),updated_at:new Date().toISOString()};
 const saved=await db.from("b2b_ai_analysis").update(entry).eq("company_key",b.company).eq("status","reserved").select("company_key").single();
 if(saved.error||!saved.data)return reply({error:"Analiz üretildi ancak kayıt doğrulanamadı. Yeniden göndermeyin."},503);
 // Save the internal suggestion only when the owner has not drafted a proposal.
 let drafted=false;
 try{
 const proposal=await db.from("b2b_sales_companies").update({offer_draft:"AI · İnceleme taslağı\n"+result.internalProposal,updated_at:new Date().toISOString()}).eq("company_key",b.company).eq("offer_draft","").in("stage",["research","reviewed","inquiry","quote","negotiation"]).select("company_key");
 drafted=!proposal.error&&proposal.data?.length===1;
 }catch{console.warn("b2b_draft_write_unavailable")}
 return reply({analysis:entry,drafted});
 }catch(e){console.warn("b2b_ai_analysis_failed",e instanceof Error?e.name:"UnknownError");await db.from("b2b_ai_analysis").update({status:"failed",updated_at:new Date().toISOString()}).eq("company_key",b.company).eq("status","reserved");return reply({error:"Analiz başarısız oldu. Çift ücretlendirmeyi önlemek için kayıt korundu."},502);}
}
