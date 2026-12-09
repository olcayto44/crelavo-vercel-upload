import {normalizePartnerCode} from "@/lib/partner-program";
import {clientIpFromRequest,rateLimit,rateLimitResponse} from "@/lib/security";
import {supabaseAdmin} from "@/lib/supabase";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
export async function POST(request:Request){
 const ip=clientIpFromRequest(request),limit=rateLimit({key:"partner-referral-click:"+ip,limit:30,windowMs:60000});
 if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 const origin=request.headers.get("origin");if(origin!==new URL(request.url).origin&&origin!=="https://www.crelavo.com"&&origin!=="https://crelavo.com")return reply({error:"Invalid origin"},403);
 if(Number(request.headers.get("content-length")??0)>4096)return reply({error:"Request too large"},413);
 const raw=await request.text();if(raw.length>4096)return reply({error:"Request too large"},413);
 let body:Record<string,unknown>;try{const value=JSON.parse(raw);if(!value||typeof value!=="object"||Array.isArray(value))throw Error();body=value;}catch{return reply({error:"Invalid request"},400);}
 const event=body.eventType??body.event_type??"click";
 if(event!=="click")return reply({error:"Only anonymous link clicks can be recorded here"},403);
 const code=normalizePartnerCode(body.partnerCode??body.partner_code??body.ref);
 const visitor=typeof body.visitorId==="string"?body.visitorId:typeof body.visitor_id==="string"?body.visitor_id:"";
 if(!/^[A-Z0-9-]{3,80}$/.test(code)||!/^[A-Za-z0-9-]{8,160}$/.test(visitor))return reply({error:"Invalid referral click"},400);
 try{
  const db=supabaseAdmin();
  const recent=await db.from("partner_referral_events").select("id").eq("partner_code",code).eq("event_type","click").eq("visitor_id",visitor).gte("created_at",new Date(Date.now()-1800000).toISOString()).limit(1);
  if(recent.error)return reply({error:"Referral tracking unavailable"},503);
  if(recent.data?.length)return reply({tracked:true,duplicate:true});
  // Raw anonymous event only; not signup, sale, or commission evidence.
  const {error}=await db.from("partner_referral_events").insert({partner_code:code,event_type:"click",visitor_id:visitor,metadata:{source:"public_click",rewardReleaseMode:"track_only_no_credit_release"}});
  return error?reply({error:"Referral tracking unavailable"},503):reply({tracked:true});
 }catch{return reply({error:"Referral tracking unavailable"},503);}
}
