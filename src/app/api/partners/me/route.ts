import {supabaseAdmin} from "@/lib/supabase";
import {rateLimit,rateLimitResponse,clientIpFromRequest} from "@/lib/security";
export const dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
export async function GET(req:Request){
 const limit=rateLimit({key:"partner-member:"+clientIpFromRequest(req),limit:30,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 const token=req.headers.get("authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1];if(!token||token.length>8192)return reply({error:"Sign in required"},401);
 try{
  const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
  if(auth.error||!user?.email_confirmed_at||!user.email)return reply({error:"Confirmed account required"},401);
  const email=user.email.trim().toLowerCase();
  // Never accept a partner code, email or user ID supplied by the browser.
  const profile=await db.from("partner_profiles").select("id,application_id,partner_code,status,payout_status").eq("email",email).maybeSingle();
  if(profile.error)return reply({error:"Partner account unavailable"},503);
  if(!profile.data){
   const app=await db.from("partner_applications").select("status").eq("email",email).order("created_at",{ascending:false}).limit(1).maybeSingle();
   if(app.error)return reply({error:"Partner account unavailable"},503);
   return reply({state:"not_active",applicationStatus:app.data?.status??null});
  }
  const p=profile.data;
  const app=await db.from("partner_applications").select("status").eq("id",p.application_id).eq("email",email).maybeSingle();
  if(app.error)return reply({error:"Partner account unavailable"},503);
  const approved=["approved","approved_pending_code","live"];
  if(!app.data||!approved.includes(app.data.status)||!approved.includes(p.status))return reply({state:"not_active",applicationStatus:app.data?.status??null});
  const code=p.partner_code;
  if(typeof code!=="string"||!/^[A-Z0-9-]{3,80}$/.test(code))return reply({error:"Partner account unavailable"},503);
  const [links,clicks,ledger]=await Promise.all([
   db.from("partner_referral_links").select("link_type,path").eq("partner_profile_id",p.id).eq("partner_code",code).eq("status","active").limit(20),
   db.from("partner_referral_events").select("id",{count:"exact",head:true}).eq("partner_code",code).eq("event_type","click"),
   db.from("partner_commission_ledger").select("package_name,commission_amount,currency,payout_status,created_at").eq("partner_code",code).order("created_at",{ascending:false}).limit(100)
  ]);
  if(links.error||clicks.error||ledger.error||clicks.count===null)return reply({error:"Partner data unavailable"},503);
  // Use only our known local landing pages, not arbitrary stored URLs. Never expose customer identities or payout details.
  const paths:Record<string,string>={main:"/",affiliate:"/affiliate",growth_intelligence:"/growth-intelligence"};
  const safeLinks=(links.data??[]).filter(x=>Object.prototype.hasOwnProperty.call(paths,x.link_type)).map(x=>({type:x.link_type,url:"https://www.crelavo.com"+paths[x.link_type]+"?ref="+encodeURIComponent(code)}));
  return reply({state:"active",code,links:safeLinks,recordedClicks:clicks.count,commissions:(ledger.data??[]).map(x=>({packageName:x.package_name,amount:x.commission_amount,currency:x.currency,status:x.payout_status,date:x.created_at})),ledgerLimit:100});
 }catch{return reply({error:"Partner data unavailable"},503);}
}
