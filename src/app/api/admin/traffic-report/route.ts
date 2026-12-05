import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {noStoreJson} from "@/lib/security";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 const a=await requireAdminPermission(request,["owner","growth","users"]);if(!a.ok)return a.response;
 const n=Number(new URL(request.url).searchParams.get("days")??"1"),days=n===7||n===30?n:1;
 try{const r=await supabaseAdmin().rpc("crelavo_traffic_report",{p_days:days,p_owner_email:process.env.ADMIN_EMAIL??""});
 if(r.error||!r.data)return noStoreJson({error:"Traffic report unavailable."},{status:503});return noStoreJson(r.data);}
 catch{return noStoreJson({error:"Traffic report unavailable."},{status:503});}
}
