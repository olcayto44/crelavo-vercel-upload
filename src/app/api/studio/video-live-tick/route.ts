import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {liveVideoEnabled} from "@/lib/studio-agent/video-live-config";
import {videoLiveTick} from "@/lib/studio-agent/video-live-worker";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=120;
// An owner-authorized pilot can advance the same durable queue on a staged production URL.
// Scheduled production cron uses the same worker once this version is released.
export async function POST(req:Request){
 try{
 if(!liveVideoEnabled()||req.headers.get("origin")!==new URL(req.url).origin)return noStoreJson({ok:false,code:"pilot_disabled"},{status:403});
 const token=bearerTokenFromRequest(req);if(!token)return noStoreJson({ok:false,code:"sign_in"},{status:401});
 const db=supabaseAdmin(),a=await db.auth.getUser(token),u=a.data.user;
 if(a.error||!u?.email_confirmed_at||u.id!==process.env.CRELAVO_VIDEO_LIVE_CANARY_ID||!process.env.ADMIN_EMAIL?.trim()||u.email?.trim().toLowerCase()!==process.env.ADMIN_EMAIL.trim().toLowerCase())return noStoreJson({ok:false,code:"owner_required"},{status:403});
 const l=rateLimit({key:"video-live-owner-tick:"+u.id,limit:4,windowMs:60000});if(!l.allowed)return rateLimitResponse(l.resetAt);
 return noStoreJson({ok:true,...await videoLiveTick()});
 }catch{return noStoreJson({ok:false,code:"pilot_tick_unconfirmed"},{status:503})}
}
