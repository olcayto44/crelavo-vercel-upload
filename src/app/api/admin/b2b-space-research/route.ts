import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
export const runtime="nodejs",dynamic="force-dynamic";
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){
 const auth=await requireAdminPermission(req,"owner");
 if(!auth.ok||auth.context.source!=="env-session")return json({error:"Yönetici oturumu gerekli."},403);
 const enabled=process.env.B2B_SPACE_RESEARCH_ENABLED==="true";
 const page=Number(new URL(req.url).searchParams.get("page")??"1");
 if(!Number.isSafeInteger(page)||page<1||page>100000)return json({error:"Geçersiz sayfa."},400);
 try{
  const db=supabaseAdmin();
  const [runs,companies]=await Promise.all([
   db.from("b2b_space_research_runs").select("research_day,market,segment,status,requested,received,qualified,added,provider_cost_usd").order("research_day",{ascending:false}).limit(14),
   db.from("b2b_space_companies").select("company_key,name,domain,country,city,segment,suggested_service,research_day,permission",{count:"exact"}).order("research_day",{ascending:false}).order("company_key",{ascending:true}).range((page-1)*25,page*25-1)
  ]);
  if(runs.error||companies.error||companies.count==null||!runs.data||!companies.data)return json({enabled,error:"Mekân Tasarımı araştırma tabloları doğrulanamadı."},503);
  // Read-only identity lookup in existing Business CRM. Never merge permissions or modify records.
  const matches=companies.data.length?await db.from("b2b_sales_companies").select("company_key,stage").in("company_key",companies.data.map(c=>c.company_key)):{data:[],error:null};
  const known=new Map((matches.data??[]).map(c=>[c.company_key,c.stage]));
  return json({enabled,runs:runs.data,total:companies.count,page,rows:companies.data.map(c=>({...c,businessStage:matches.error?null:known.get(c.company_key)??null})),businessLookupVerified:!matches.error});
 }catch{return json({enabled,error:"Araştırma veritabanına erişilemedi."},503);}
}
