import {customerVideoTariff,customerVideoUserAllowed,customerVideoReadEnabled,isolatedVideoReadEnabled,isolatedVideoReadUser,isolatedVideoReadOrigin} from "@/lib/studio-agent/customer-video-config";
import {liveVideoEnabled,liveVideoOrigin} from "@/lib/studio-agent/video-live-config";
import {z} from "zod";
import {signRunwayCustomerVideo} from "@/lib/studio-agent/runway-customer";
import {signWanCustomerVideo} from "@/lib/studio-agent/wan-customer";
import {signVerifiedStudioVideo} from "@/lib/studio-agent/video-live-delivery";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=60;
const origin=liveVideoOrigin;
export async function POST(req:Request){
 try{
 const isolated=isolatedVideoReadEnabled();
 if(req.headers.get("origin")!==new URL(req.url).origin||(!liveVideoEnabled()&&!customerVideoReadEnabled()&&!isolated))return noStoreJson({ok:false,code:"download_disabled"},{status:403});
 const token=bearerTokenFromRequest(req);if(!token)return noStoreJson({ok:false,code:"sign_in"},{status:401});
 const db=supabaseAdmin(),auth=await db.auth.getUser(token),owner=auth.data.user?.id;
 if(auth.error||!owner||!auth.data.user?.email_confirmed_at)return noStoreJson({ok:false,code:"verified_account_required"},{status:403});
 const pilot=liveVideoEnabled()&&owner===process.env.CRELAVO_VIDEO_LIVE_CANARY_ID&&!!process.env.ADMIN_EMAIL?.trim()&&auth.data.user.email?.trim().toLowerCase()===process.env.ADMIN_EMAIL.trim().toLowerCase();
 if(isolated&&!await isolatedVideoReadUser(db,auth.data.user!))return noStoreJson({ok:false,code:"fixture_required"},{status:403});
 if(!pilot&&!customerVideoReadEnabled()&&!isolated)return noStoreJson({ok:false,code:"download_disabled"},{status:403});
 const tariff=pilot?process.env.CRELAVO_VIDEO_LIVE_TARIFF_VERSION!:customerVideoTariff;
 const limit=rateLimit({key:"studio-video-download:"+owner,limit:3,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 const params=new URL(req.url).searchParams;
 const id=z.string().uuid().parse(params.get("id"));
 const mode=z.enum(["download","preview"]).parse(params.get("mode")??"download");
 
 const wan=isolated?null:await signWanCustomerVideo(db,owner,id,mode);
 const runway=isolated||wan?null:await signRunwayCustomerVideo(db,owner,id,mode);
 const signed=wan??runway??await signVerifiedStudioVideo(db,owner,id,tariff,mode,isolated?isolatedVideoReadOrigin:origin);
 return noStoreJson({ok:true,...signed});
 }catch{return noStoreJson({ok:false,code:"delivery_unverified"},{status:409})}
}
