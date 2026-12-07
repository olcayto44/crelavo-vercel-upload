import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {auditUpscaleCreditEconomics} from "@/lib/upscale-credit-economics-audit";
export const dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
export async function GET(req:Request){
 const auth=await requireAdminPermission(req,["finance","credits"]);if(!auth.ok)return auth.response;
 try{
 const db=supabaseAdmin();
 const [m,p,f,w,c]=await Promise.all([
  db.from("credit_product_map").select("plan_id,credits,kind").limit(101),
  db.from("payment_transactions").select("id",{count:"exact",head:true}),
  db.from("payment_fulfillments").select("id",{count:"exact",head:true}).eq("status","fulfilled"),
  db.from("payment_fulfillments").select("id",{count:"exact",head:true}).eq("status","pending_user"),
  db.from("studio_whop_credit_commits").select("payment_id",{count:"exact",head:true})
 ]);
 if(m.error||p.error||f.error||w.error||c.error||!m.data||m.data.length>100||[p.count,f.count,w.count,c.count].some(n=>n===null))return reply({ok:false,code:"review_data_unavailable"},503);
 return reply({ok:true,...auditUpscaleCreditEconomics(m.data,{payments:p.count!,fulfilled:f.count!,pending:w.count!,creditCommits:c.count!})});
 }catch{return reply({ok:false,code:"review_data_unavailable"},503)}
}
