import {z} from "zod";
import {heldMediaApproval,heldMediaPilotEnabled,existingHeldMedia,enqueueHeldMedia} from "@/lib/business-held-media";
import {bindProductPlan} from "@/lib/business-product-reference";
import {resolveBusinessProduct} from "@/lib/business-product-reference-server";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {businessVideoQuote,creativeVideoInput} from "@/lib/business-video-bridge";
import {rateLimit,rateLimitResponse,noStoreJson} from "@/lib/security";
export const dynamic="force-dynamic";
const inputSchema=creativeVideoInput.extend({approval:heldMediaApproval.optional(),product:z.strictObject({brandId:z.string().uuid(),productId:z.string().uuid()}).optional()});
export async function POST(request:Request){
 try{
 const token=bearerTokenFromRequest(request);if(!token)return noStoreJson({error:"Sign in required."},{status:401});
 const auth=await supabaseAdmin().auth.getUser(token);if(auth.error||!auth.data.user||!auth.data.user.email_confirmed_at)return noStoreJson({error:"Verified session required."},{status:401});
 if(process.env.CRELAVO_BUSINESS_ENTITLEMENTS_READ_ENABLED!=="1")return noStoreJson({error:"Creative planning is not enabled."},{status:503});
 const limit=rateLimit({key:"business-video-quote:"+auth.data.user.id,limit:10,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 const input=inputSchema.safeParse(await request.json().catch(()=>null));if(!input.success)return noStoreJson({error:"Invalid video brief, duration or aspect."},{status:400});
 const {product,approval,...brief}=input.data;
 const queueEnabled=heldMediaPilotEnabled(auth.data.user.id)&&!product;
 if(approval){if(!queueEnabled)return noStoreJson({error:"queue_pilot_disabled"},{status:403});const replay=await existingHeldMedia(auth.data.user.id,"video",approval,brief);if(replay)return noStoreJson(replay);}
 const q=await businessVideoQuote(auth.data.user.id,brief);
 let quoteHash=q.quoteHash,referenceVerified=false;
 if(product){
 if(process.env.VERCEL_ENV==="production"||process.env.NEXT_PUBLIC_SUPABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||process.env.CRELAVO_BUSINESS_BRAND_TEST_ENABLED!=="1")return noStoreJson({error:"Product reference pilot is disabled."},{status:503});
 const ref=await resolveBusinessProduct(auth.data.user.id,product.brandId,product.productId).catch(()=>null);
 if(!ref)return noStoreJson({error:"Selected product reference requires renewed review."},{status:409});
 quoteHash=bindProductPlan(q.quoteHash,"video",product.productId,ref);referenceVerified=true;
 }
 const blockers=[...q.blockers,...(referenceVerified?["product_reference_dispatch_not_enabled"]:[])];
 if(approval){if(approval.planHash!==quoteHash||blockers.length)return noStoreJson({error:"Quote changed or requires review."},{status:409});return noStoreJson(await enqueueHeldMedia({owner:auth.data.user.id,kind:"video",approval,brief,termId:q.termId,period:q.period.index,tariff:null,maximumCost:null}));}
 return noStoreJson({queueEnabled:queueEnabled&&blockers.length===0,quoteHash,referenceVerified,referenceGenerationEnabled:false,modelId:q.modelId,duration:q.duration,aspect:q.aspect,period:q.period,remainingVideos:q.remainingVideos,remainingSeconds:q.remainingSeconds,eligible:blockers.length===0,blockers,dispatchEnabled:false,reserved:false});
 }catch(e){
 const reason=e instanceof Error?e.message:"";
 const known=["creative_term_review_required","creative_package_unverified","creative_duration_outside_package","creative_period_unverified","creative_video_budget_unapproved","creative_cost_review_required","creative_balance_review_required","creative_tariff_changed"];
 return noStoreJson({error:known.includes(reason)?reason:"Creative planning temporarily unavailable.",dispatchEnabled:false},{status:known.includes(reason)?409:503});
 }
}
