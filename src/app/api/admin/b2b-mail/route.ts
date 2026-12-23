import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {optionalProviderEnv} from "@/lib/providers/env";
import {researchDay} from "@/lib/b2b-scheduled-research";
import {b2bMarkets} from "@/lib/b2b-research";

export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const fail=(error:string,status=400)=>reply({error},status);
async function owner(req:Request){
  const auth=await requireAdminPermission(req,"owner");
  return auth.ok && auth.context.source==="env-session";
}

export async function GET(req:Request){
  if(!await owner(req))return fail("Sahip oturumu gerekli.",403);
  try{
    const db=supabaseAdmin();
    const params=new URL(req.url).searchParams;
    if(params.has("recipients")){
      const market=params.get("market"),day=params.get("day");
      if(!b2bMarkets.some(m=>m.id===market))return fail("Pazar seçin.");
      if(day && (!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||
        new Date(day).toISOString().slice(0,10)!==day||day>researchDay()))return fail("Araştırma tarihi geçersiz.");
      const query=db.from("b2b_email_consent")
        .select("email,b2b_sales_companies!inner(country,stage,research_day)")
        .is("revoked_at",null).lte("consent_at",new Date().toISOString())
        .eq("b2b_sales_companies.country",market)
        .neq("b2b_sales_companies.stage","do_not_contact");
      if(day)query.eq("b2b_sales_companies.research_day",day);
      const result=await query.order("email").limit(501);
      if(result.error||!result.data)return fail("İzinli adresler alınamadı.",503);
      return reply({emails:result.data.slice(0,500).map(row=>row.email),more:result.data.length>500});
    }
    const [counts,consent]=await Promise.all([Promise.all(["all","accepted","failed","reserved","blocked","pending"].map(state=>{
      const q=db.from("b2b_email_queue").select("id",{count:"exact",head:true});
      if(state!=="pending")q.eq("send_day",researchDay());
      if(state!=="all")q.eq("state",state);
      return q;
    })),db.from("b2b_email_consent").select("email",{count:"exact",head:true}).is("revoked_at",null).lte("consent_at",new Date().toISOString())]);
    if(consent.error||consent.count==null||counts.some(r=>r.error||r.count==null))return fail("Supabase e-posta tablolarına erişilemiyor. b2b-capacity.sql kurulumunu kontrol edin.",503);
    const [used,accepted,failed,reserved,blocked,pending]=counts.map(r=>r.count);
    const metrics=await db.rpc("b2b_campaign_metrics");
    return reply({campaigns:metrics.error?null:metrics.data,used,accepted,failed,reserved,blocked,pending,consented:consent.count,dailyLimit:500,enabled:process.env.B2B_EMAIL_ENABLED==="true",
      resend:Boolean(optionalProviderEnv("resend")),cron:(process.env.CRON_SECRET?.trim().length??0)>=24});
  }catch{return fail("Veritabanı bağlantısı kurulamadı.",503)}
}

export async function POST(req:Request){
  if(!await owner(req)||process.env.VERCEL_ENV!=="production"||new URL(req.url).origin!=="https://www.crelavo.com"||req.headers.get("origin")!=="https://www.crelavo.com")return fail("Canlı sitede sahip oturumu gerekli.",403);
  const text=await req.text();
  if(text.length>60000)return fail("İstek çok büyük.",413);
  let data:Record<string,unknown>;
  try{data=JSON.parse(text)}catch{return fail("Geçersiz istek.")}
  if(data?.confirmed!==true)return fail("Açık onay gerekli.");
  const field=(key:string)=>typeof data[key]==="string"?data[key].trim():"";
  try{
    const db=supabaseAdmin();
    if(data.action==="consent"||data.action==="revoke"){
      const email=field("email").toLowerCase(),company_key=field("company");
      if(!company_key||company_key.length>300||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||/[,;<>]/.test(email))return fail("Firma ve adresi kontrol edin.");
      if(data.action==="revoke"){
        const r=await db.from("b2b_email_consent").update({revoked_at:new Date().toISOString()}).eq("email",email).eq("company_key",company_key).is("revoked_at",null).select("email");
        return r.error||!r.data?.length?fail("Aktif izin bulunamadı.",409):reply({message:"İzin iptal edildi."});
      }
      const evidence=field("evidence"),time=Date.parse(field("time"));
      if(!evidence||evidence.length>500||!Number.isFinite(time)||time>Date.now())return fail("İzin tarihi ve kanıt referansı gerekli.");
      const company=await db.from("b2b_sales_companies").select("stage").eq("company_key",company_key).single();
      if(company.error||company.data.stage==="do_not_contact")return fail("Bu firmaya izin eklenemiyor.",409);
      const r=await db.from("b2b_email_consent").insert({email,company_key,evidence,consent_at:new Date(time).toISOString()});
      return r.error?fail("İzin eklenemedi. Mevcut veya iptal edilmiş izinlerin üzerine yazılamaz.",409):reply({message:"İzin kaydedildi. Henüz gönderim planlanmadı."});
    }
    if(data.action!=="queue")return fail("Geçersiz işlem.");
    const country=field("country"),subject=field("subject"),body=field("body"),campaign=field("campaign");
    const emails=[...new Set(field("emails").toLowerCase().split(/\s+/))];
    if(!b2bMarkets.some(m=>m.id===country)||!campaign||campaign.length>100||!subject||subject.length>200||/[\r\n]/.test(subject)||!body||body.length>20000||emails.length>500||emails.some(e=>!e||e.length>254||!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(e)))return fail("Kampanya bilgilerini ve en fazla 500 adresi kontrol edin.");
    const reminder=field("reminder")==="on",reminder_subject=field("reminderSubject"),reminder_body=field("reminderBody");
    if(reminder&&(!reminder_subject||reminder_subject.length>200||/[\r\n]/.test(reminder_subject)||!reminder_body||reminder_body.length>3000))return fail("Takip konusu ve metnini kontrol edin.");
    const args={market:country,addresses:emails,campaign_id:campaign,title:subject,content_text:body};
    const result=reminder?await db.rpc("queue_b2b_sequence",{...args,reminder_subject,reminder_body}):await db.rpc("queue_b2b_campaign",args);
    if(result.error)return fail("Kampanya kaydedilemedi. Supabase kurulumunu kontrol edin.",503);
    return reply({message:result.data+" adres eklendi. İzin, ülke, iletişim engeli veya tekrar nedeniyle atlanan adres sayısı "+(emails.length-result.data)+"."});
  }catch{return fail("İşlem tamamlanamadı.",503)}
}
