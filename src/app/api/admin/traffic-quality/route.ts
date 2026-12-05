import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {noStoreJson} from "@/lib/security";
import {summarizeQuality,type QualityVisit} from "@/lib/admin-traffic-quality";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=60;
export async function GET(request:Request){
 const auth=await requireAdminPermission(request,"owner");if(!auth.ok)return auth.response;
 const params=new URL(request.url).searchParams,days=Number(params.get("days")??7),country=(params.get("country")??"").toUpperCase();
 if(![1,7,30].includes(days)||country&&!/^[A-Z]{2}$/.test(country))return noStoreJson({error:"invalid_report_request"},{status:400});
 try{const db=supabaseAdmin(),now=new Date(),day=new Date(now.getTime()+10800000);day.setUTCHours(0,0,0,0);const since=new Date(day.getTime()-10800000-(days-1)*86400000).toISOString();
 const items:QualityVisit[]=[];let done=false;for(let i=0;i<20;i++){
 let q=db.from("visitor_sessions").select("country,source,device,landing_path,referrer,utm_term,user_id,first_seen_at,last_seen_at,active_seconds,page_views").eq("is_admin",false).not("visitor_id","is",null).gte("first_seen_at",since).lte("first_seen_at",now.toISOString()).order("first_seen_at").order("anonymous_id").range(i*500,(i+1)*500-1);
 if(country)q=q.eq("country",country);const r=await q;if(r.error||!r.data)throw Error("read");items.push(...r.data);if(r.data.length<500){done=true;break}}
 if(!done)return noStoreJson({error:"report_limit_exceeded"},{status:503});
 const ids=[...new Set(items.flatMap(v=>v.user_id?[v.user_id]:[]))],excluded=new Set<string>(),owners=new Set([process.env.ADMIN_EMAIL??"",...(process.env.ADMIN_EMAILS??"").split(",")].map(v=>v.trim().toLowerCase()).filter(Boolean));
 for(let i=0;i<ids.length;i+=200){const r=await db.from("profiles").select("id,role,email").in("id",ids.slice(i,i+200));if(r.error||!r.data)throw Error("profile");for(const p of r.data)if(p.role==="admin"||owners.has((p.email??"").toLowerCase()))excluded.add(p.id);}
 const installation=await db.from("crelavo_analytics_installation").select("installed_at").eq("id",true).maybeSingle();if(installation.error)throw Error("coverage");
 return noStoreJson({days,country,since,updatedAt:now.toISOString(),coverageStart:installation.data?.installed_at??null,...summarizeQuality(items.filter(v=>!v.user_id||!excluded.has(v.user_id)),now.getTime())});
 }catch{return noStoreJson({error:"report_unavailable"},{status:503})}
}
