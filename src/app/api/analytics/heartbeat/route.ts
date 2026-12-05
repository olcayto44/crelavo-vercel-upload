import {clientIpFromRequest,noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {getSessionUser} from "@/lib/crelavo/sessionCookie";
import {isAdminRequest} from "@/lib/admin-guard";
import {resolveCountry} from "@/lib/ip-geolocation";
function safe(v:unknown,max:number){return typeof v==="string"?v.replace(/[\u0000-\u001f\u007f]/g,"").trim().slice(0,max):""}
function pathOnly(v:unknown){const s=safe(v,500).split("?")[0].split("#")[0];return s.startsWith("/")&&!s.startsWith("//")&&!s.includes("\\")?s:"/";}
function sourceOf(b:Record<string,unknown>,referrer:string){const source=safe(b.utmSource,120).toLowerCase();if(source)return source;if(safe(b.gclid,220)||safe(b.gbraid,220)||safe(b.wbraid,220))return "google";if(safe(b.fbclid,220))return "meta";if(safe(b.ref,120))return "affiliate";try{const h=new URL(referrer).hostname.toLowerCase();if(h==="crelavo.com"||h.endsWith(".crelavo.com"))return "direct";if(h==="google.com"||h.includes("google."))return "google";if(h.endsWith("instagram.com"))return "instagram";if(h.endsWith("facebook.com")||h==="fb.com")return "facebook";if(h.endsWith("tiktok.com"))return "tiktok";if(h.endsWith("youtube.com")||h==="youtu.be")return "youtube";if(h.endsWith("linkedin.com"))return "linkedin";if(h.endsWith("bing.com"))return "bing";return h.slice(0,120);}catch{return "direct";}}
export async function POST(request:Request){
 if(request.headers.get("sec-gpc")==="1"||request.headers.get("dnt")==="1")return noStoreJson({ok:true,tracking:"opted_out"});
 const origin=request.headers.get("origin");if(origin&&origin!==new URL(request.url).origin)return noStoreJson({error:"Invalid origin."},{status:403});
 const ip=clientIpFromRequest(request);const limit=rateLimit({key:"analytics-heartbeat:"+ip,limit:180,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 const ua=request.headers.get("user-agent")??"";if(/bot\b|crawler|spider|headlesschrome|preview/i.test(ua))return noStoreJson({ok:true,tracking:"excluded"});
 try{
 const raw=await request.text();if(raw.length>12000)return noStoreJson({error:"Payload too large."},{status:413});
 const b=JSON.parse(raw) as Record<string,unknown>;if(!b||typeof b!=="object")return noStoreJson({error:"Invalid request."},{status:400});
 const visitor=safe(b.visitorId??b.sessionId,160);if(!/^[a-zA-Z0-9_-]{16,160}$/.test(visitor))return noStoreJson({error:"Visitor id required."},{status:400});
 const path=pathOnly(b.path);if(/^\/api(\/|$)/i.test(path))return noStoreJson({ok:true,tracking:"excluded"});
 const db=supabaseAdmin();const token=bearerTokenFromRequest(request);
 let user:{id:string;email?:string|null}|null=null;
 if(token){const a=await db.auth.getUser(token);if(!a.error&&a.data.user)user=a.data.user;}
 if(!user){const legacy=await getSessionUser().catch(()=>null);if(legacy?.id){const a=await db.auth.admin.getUserById(legacy.id);if(!a.error&&a.data.user?.id===legacy.id)user=a.data.user;}}
 let admin=isAdminRequest(request)||/^\/(admin|wp-admin)(\/|$)/i.test(path);
 if(user){const ownerEmails=String(process.env.ADMIN_EMAILS??process.env.ADMIN_EMAIL??"").split(",").map(x=>x.trim().toLowerCase());
 const p=await db.from("profiles").select("role").eq("id",user.id).maybeSingle();if(p.error)throw Error("profile_unavailable");
 admin=admin||ownerEmails.includes(String(user.email??"").toLowerCase())||p.data?.role==="admin";
 }
 const ref=safe(b.referrer,500);let safeRef="";try{const u=new URL(ref);safeRef=u.origin;}catch{}
 const country=await resolveCountry(ip,request.headers.get("x-vercel-ip-country")||request.headers.get("x-vercel-ip-country-code")||request.headers.get("cf-ipcountry"));
 const source=sourceOf(b,safeRef),medium=safe(b.utmMedium,120)||((safe(b.gclid,220)||safe(b.gbraid,220)||safe(b.wbraid,220))?"cpc":safe(b.fbclid,220)?"social":safeRef&&source!=="direct"?"referral":"none");
 const result=await db.rpc("crelavo_record_visit",{p_visitor:visitor,p_user:user?.id??null,p_admin:admin,p_path:path,p_title:safe(b.title,200),p_country:safe(country,80)||"Unknown",p_device:/android|iphone|ipad|mobile/i.test(ua)?"mobile":"desktop",p_referrer:safeRef,p_source:source,p_medium:medium,p_campaign:safe(b.utmCampaign,180),p_term:safe(b.utmTerm,180),p_content:safe(b.utmContent,180)});
 if(result.error||typeof result.data!=="string")return noStoreJson({error:"analytics_unavailable",persistence:"unavailable"},{status:503});
 return noStoreJson({ok:true,persistence:"available"});
 }catch{return noStoreJson({error:"analytics_unavailable",persistence:"unavailable"},{status:503})}
}
