import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {businessVideoQuote,creativeVideoInput} from "@/lib/business-video-bridge";
import {rateLimit,rateLimitResponse,noStoreJson} from "@/lib/security";
export const dynamic="force-dynamic";
export async function POST(request:Request){
 try{
 const token=bearerTokenFromRequest(request);if(!token)return noStoreJson({error:"Sign in required."},{status:401});
 const auth=await supabaseAdmin().auth.getUser(token);if(auth.error||!auth.data.user||!auth.data.user.email_confirmed_at)return noStoreJson({error:"Verified session required."},{status:401});
 if(process.env.CRELAVO_BUSINESS_ENTITLEMENTS_READ_ENABLED!=="1")return noStoreJson({error:"Creative planning is not enabled."},{status:503});
 const limit=rateLimit({key:"business-video-quote:"+auth.data.user.id,limit:10,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 const input=creativeVideoInput.safeParse(await request.json().catch(()=>null));if(!input.success)return noStoreJson({error:"Invalid video brief, duration or aspect."},{status:400});
 const q=await businessVideoQuote(auth.data.user.id,input.data);
 return noStoreJson({quoteHash:q.quoteHash,modelId:q.modelId,duration:q.duration,aspect:q.aspect,period:q.period,remainingVideos:q.remainingVideos,remainingSeconds:q.remainingSeconds,eligible:q.quoteEligible,blockers:q.blockers,dispatchEnabled:false,reserved:false});
 }catch(e){
 const reason=e instanceof Error?e.message:"";
 const known=["creative_term_review_required","creative_package_unverified","creative_duration_outside_package","creative_period_unverified","creative_video_budget_unapproved","creative_cost_review_required","creative_balance_review_required","creative_tariff_changed"];
 return noStoreJson({error:known.includes(reason)?reason:"Creative planning temporarily unavailable.",dispatchEnabled:false},{status:known.includes(reason)?409:503});
 }
}
