import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
export const runtime="nodejs",dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const origin="https://www.crelavo.com";
const validCompany=(s:string)=>s.length<=300&&/^(TR|US|GB|DE|AE|QA|SG|CA):[a-z0-9.-]{3,253}$/.test(s);
const validEmail=(s:string)=>s.length<=254&&/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/.test(s);
async function owner(req:Request){const a=await requireAdminPermission(req,"owner");return a.ok&&a.context.source==="env-session";}
const writable=(req:Request)=>process.env.VERCEL_ENV==="production"&&new URL(req.url).origin===origin;
export async function GET(req:Request){
 if(!await owner(req))return reply({error:"Sahip oturumu gerekli."},403);
 const query=new URL(req.url).searchParams,company=query.get("company")??"",page=Number(query.get("page")??"1");
 if(!validCompany(company)||!Number.isSafeInteger(page)||page<1||page>100000)return reply({error:"Geçersiz firma veya sayfa."},400);
 try{
  const r=await supabaseAdmin().from("b2b_space_consent_status").select("email,evidence_ref,confirmed_at,revoked_at,status",{count:"exact"}).eq("company_key",company).order("email").range((page-1)*25,page*25-1);
  if(r.error||!r.data||r.count==null)return reply({error:"Mekân izin tablosu doğrulanamadı."},503);
  return reply({rows:r.data,total:r.count,page,writable:writable(req),sendingEnabled:false});
 }catch{return reply({error:"İzin verisi alınamadı."},503);}
}
export async function POST(req:Request){
 if(!await owner(req)||!writable(req)||req.headers.get("origin")!==origin)return reply({error:"Canlı sitede sahip oturumu gerekli."},403);
 let data:Record<string,unknown>;
 try{const raw=await req.text();if(raw.length>2048)return reply({error:"İstek çok büyük."},413);data=JSON.parse(raw);}catch{return reply({error:"Geçersiz istek."},400);}
 if(!data||data.confirmed!==true)return reply({error:"Açık onay gerekli."},400);
 const get=(k:string)=>typeof data[k]==="string"?(data[k] as string).trim():"";
 const action=get("action"),company=get("company"),email=get("email").toLowerCase();
 if(!validCompany(company)||!validEmail(email))return reply({error:"Firma veya e-posta geçersiz."},400);
 try{
  const db=supabaseAdmin();
  if(action==="revoke"){
   const r=await db.rpc("revoke_b2b_space_consent",{p_company:company,p_email:email});
   if(r.error)return reply({error:"İptal kaydedilemedi."},503);
   return r.data===true?reply({message:"Mekân Tasarımı izni iptal edildi."}):reply({error:"İptal edilecek aktif kayıt yok."},409);
  }
  if(action!=="record"||data.doubleOptInAttested!==true)return reply({error:"Mekân Tasarımı için belgeli çift onay gerekli."},400);
  const evidence=get("evidence"),stamp=get("confirmedAt"),time=Date.parse(stamp);
  if(!evidence||evidence.length>500||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(stamp)||!Number.isFinite(time)||time>Date.now()||new Date(time).toISOString()!==stamp)
   return reply({error:"Kanıt referansı ve geçerli onay zamanı gerekli."},400);
  const r=await db.rpc("record_b2b_space_consent",{p_company:company,p_email:email,p_evidence:evidence,p_confirmed_at:stamp});
  if(r.error)return reply({error:"İzin kaydedilemedi. Veritabanı kurulumunu kontrol edin."},503);
  return r.data===true?reply({message:"Belgeli izin kaydedildi. Gönderim yapılmadı."}):reply({error:"Firma, mevcut/iptal edilmiş izin veya iletişim engelini kontrol edin."},409);
 }catch{return reply({error:"İşlem tamamlanamadı."},503);}
}
