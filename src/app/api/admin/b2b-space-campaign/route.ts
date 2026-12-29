import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {b2bMarkets} from "@/lib/b2b-research";
export const dynamic="force-dynamic",runtime="nodejs";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const origin="https://www.crelavo.com";
const writable=(req:Request)=>process.env.VERCEL_ENV==="production"&&new URL(req.url).origin===origin;
async function owner(req:Request){const a=await requireAdminPermission(req,"owner");return a.ok&&a.context.source==="env-session";}
export async function GET(req:Request){
 if(!await owner(req))return reply({error:"Sahip oturumu gerekli."},403);
 try{
  const db=supabaseAdmin(),[staged,cancelled,capacity]=await Promise.all([
   db.from("b2b_space_campaign_queue").select("id",{count:"exact",head:true}).eq("state","staged"),
   db.from("b2b_space_campaign_queue").select("id",{count:"exact",head:true}).eq("state","cancelled"),
   db.from("b2b_growth_capacity_today").select("day,business_used,space_used,business_limit,space_limit,verified_at").maybeSingle()
  ]);
  if(staged.error||cancelled.error||capacity.error||staged.count==null||cancelled.count==null||!capacity.data)return reply({error:"Kampanya ve ortak kapasite SQL kurulumu doğrulanamadı."},503);
  const delivery=await db.rpc("b2b_space_delivery_summary");
  return reply({staged:staged.count,cancelled:cancelled.count,capacity:capacity.data,writable:writable(req),sendingEnabled:false,delivery:delivery.error?null:delivery.data});
 }catch{return reply({error:"Kampanya verisi alınamadı."},503);}
}
export async function POST(req:Request){
 if(!await owner(req)||!writable(req)||req.headers.get("origin")!==origin)return reply({error:"Canlı sitede sahip oturumu gerekli."},403);
 let data:Record<string,unknown>;
 try{const raw=await req.text();if(raw.length>60000)return reply({error:"İstek çok büyük."},413);data=JSON.parse(raw)}catch{return reply({error:"Geçersiz istek."},400)}
 if(!data||data.confirmed!==true)return reply({error:"Açık onay gerekli."},400);
 const get=(k:string)=>typeof data[k]==="string"?(data[k] as string).trim():"";
 const campaign=get("campaign"),action=get("action");
 if(!campaign||campaign.length>100)return reply({error:"Kampanya kimliği gerekli."},400);
 try{
  const db=supabaseAdmin();
  if(action==="cancel"){
   const r=await db.rpc("cancel_b2b_space_campaign",{p_campaign:campaign});
   return r.error?reply({error:"İptal doğrulanamadı."},503):reply({message:r.data+" hazırlanan kayıt iptal edildi.",sendingEnabled:false});
  }
  if(action!=="stage")return reply({error:"Geçersiz işlem."},400);
  const market=get("market"),subject=get("subject"),body=get("body"),addresses=get("addresses").toLowerCase().split(/\s+/);
  if(!b2bMarkets.some(m=>m.id===market)||!subject||subject.length>200||/[\r\n]/.test(subject)||!body||body.length>20000||addresses.length>100||new Set(addresses).size!==addresses.length||addresses.some(a=>!a||a.length>254||!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(a)))
   return reply({error:"Pazar, içerik ve en fazla 100 benzersiz belgeli adresi kontrol edin."},400);
  const r=await db.rpc("stage_b2b_space_campaign",{p_campaign:campaign,p_market:market,p_addresses:addresses,p_subject:subject,p_body:body});
  if(r.error||r.data!==addresses.length)return reply({error:"Kayıt oluşturulmadı. Aynı kampanya, geçerli kategori izni ve ülke eşleşmesini kontrol edin."},409);
  return reply({message:r.data+" kayıt hazırlık kuyruğuna eklendi. Gönderim yapılmadı.",sendingEnabled:false});
 }catch{return reply({error:"Kampanya işlemi tamamlanamadı."},503);}
}
