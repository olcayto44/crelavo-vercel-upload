import {z} from "zod";
import {createHash} from "node:crypto";
import {heldMediaApproval,heldMediaPilotEnabled,existingHeldMedia,enqueueHeldMedia} from "@/lib/business-held-media";
import {bindProductPlan} from "@/lib/business-product-reference";
import {resolveBusinessProduct} from "@/lib/business-product-reference-server";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
import {businessAllowanceWindow} from "@/lib/business-whop-event";
import {businessImagePlan} from "@/lib/business-image-plan";
export const dynamic="force-dynamic";
const enabled=()=>process.env.VERCEL_ENV!=="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://bwzxdxqgrgbsvndinmrv.supabase.co"&&process.env.CRELAVO_BUSINESS_ENTITLEMENTS_READ_ENABLED==="1"&&process.env.CRELAVO_BUSINESS_BRAND_TEST_ENABLED==="1";
const schema=z.strictObject({approval:heldMediaApproval.optional(),productId:z.string().uuid().optional(),brandId:z.string().uuid(),purpose:z.enum(["product_packshot","lifestyle","social_ad","marketplace_listing"]),request:z.strictObject({prompt:z.string().trim().min(10).max(1500),aspect:z.enum(["1:1","16:9","4:3","3:2","2:3","3:4","9:16","21:9"])})});
async function owner(request:Request){const token=bearerTokenFromRequest(request);if(!token)return null;const auth=await supabaseAdmin().auth.getUser(token);return !auth.error&&auth.data.user?.email_confirmed_at?auth.data.user.id:null}
export async function GET(request:Request){
 try{const user=await owner(request);if(!user)return noStoreJson({error:"Verified session required."},{status:401});if(!enabled())return noStoreJson({enabled:false,brands:[],products:[],dispatchEnabled:false});const db=supabaseAdmin();const [brands,products]=await Promise.all([db.from("business_brand_workspaces").select("id,name").eq("user_id",user).is("archived_at",null).limit(20),db.from("business_brand_products").select("id,workspace_id,name,sku").eq("user_id",user).is("archived_at",null).limit(100)]);if(brands.error||products.error)throw Error("brand_unavailable");return noStoreJson({enabled:true,brands:brands.data??[],products:products.data??[],dispatchEnabled:false})}catch{return noStoreJson({error:"Image planning unavailable."},{status:503})}
}
export async function POST(request:Request){
 try{
 const user=await owner(request);if(!user)return noStoreJson({error:"Verified session required."},{status:401});if(!enabled())return noStoreJson({error:"Image planning is disabled."},{status:503});
 const limit=rateLimit({key:"business-image-quote:"+user,limit:10,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 const raw=await request.text();if(raw.length>6000)return noStoreJson({error:"Request too large."},{status:413});const input=schema.safeParse(JSON.parse(raw));if(!input.success)return noStoreJson({error:"Invalid image plan."},{status:400});
 const {approval,productId,...brief}=input.data;
 const queueEnabled=heldMediaPilotEnabled(user)&&!productId;
 if(approval){if(!queueEnabled)return noStoreJson({error:"queue_pilot_disabled"},{status:403});const replay=await existingHeldMedia(user,"image",approval,brief);if(replay)return noStoreJson(replay);}
 const db=supabaseAdmin(),now=new Date().toISOString();
 const [terms,brand]=await Promise.all([db.from("business_creative_terms").select("id,billing,starts_at,ends_at,images_limit").eq("user_id",user).eq("status","active").lte("starts_at",now).gt("ends_at",now).limit(2),db.from("business_brand_workspaces").select("id").eq("id",input.data.brandId).eq("user_id",user).is("archived_at",null).maybeSingle()]);
 if(terms.error||brand.error)throw Error("image_account_unavailable");
 if(!brand.data||terms.data?.length!==1)return noStoreJson({error:"Verified active brand and subscription required."},{status:409});
 const term=terms.data[0],w=term.billing==="annual"||term.billing==="monthly"?businessAllowanceWindow(term.starts_at,term.ends_at,now,term.billing):null;
 if(!w)return noStoreJson({error:"Subscription period requires review."},{status:409});
 const [period,budget,jobs]=await Promise.all([db.from("business_creative_periods").select("images_limit,images_used,images_reserved").eq("user_id",user).eq("term_id",term.id).eq("period_index",w.index).maybeSingle(),db.from("business_creative_image_budgets").select("tariff_version,cap_micro_usd").eq("user_id",user).eq("term_id",term.id).eq("period_index",w.index).maybeSingle(),db.from("business_creative_image_jobs").select("estimate_micro_usd,actual_micro_usd",{count:"exact"}).eq("user_id",user).eq("term_id",term.id).eq("period_index",w.index).limit(1001)]);
 if(period.error||budget.error||jobs.error||jobs.count===null||jobs.count!==(jobs.data?.length??0)||jobs.count>1000)throw Error("image_balance_unavailable");
 if(period.data&&period.data.images_limit!==term.images_limit)throw Error("image_limit_mismatch");
 const remaining=term.images_limit-(period.data?.images_used??0)-(period.data?.images_reserved??0);
 let tariff:unknown=null;
 if(budget.data){const t=await db.from("business_creative_image_tariffs").select("version,max_micro_usd,evidence_ref,enabled").eq("version",budget.data.tariff_version).maybeSingle();if(t.error)throw Error("tariff_unavailable");if(t.data)tariff={version:t.data.version,maxMicroUSD:t.data.max_micro_usd,evidenceRef:t.data.evidence_ref,enabled:t.data.enabled}}
 const q=businessImagePlan(brief,user,remaining,tariff);
 let planHash=createHash("sha256").update(JSON.stringify({version:"business-image-period-v1",base:q.planHash,term:term.id,period:w.index,cap:budget.data?.cap_micro_usd??null})).digest("hex"),referenceVerified=false;
 if(productId){
 const asset=await resolveBusinessProduct(user,brief.brandId,productId).catch(()=>null);
 if(!asset)return noStoreJson({error:"Selected product reference requires renewed review."},{status:409});
 planHash=bindProductPlan(planHash,"image",productId,asset);
 referenceVerified=true;
 }
 const spent=(jobs.data??[]).reduce((sum,j)=>sum+Number(j.actual_micro_usd??j.estimate_micro_usd),0);
 const cap=Number(budget.data?.cap_micro_usd??0);
 if(![spent,cap].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error("image_cost_unavailable");
 const combined=await db.rpc("business_check_media_budget",{p_user:user,p_term:term.id,p_period:w.index,p_add:q.maximumProviderMicroUSD??0});
 if(combined.error&&!['creative_media_budget_unapproved','creative_media_cost_limit'].includes(combined.error.message))throw Error("image_cost_unavailable");
 const blockers=[...(referenceVerified?["product_reference_dispatch_not_enabled"]:[]),...(combined.error?[combined.error.message]:[]),...q.blockers,...(!budget.data?["image_budget_unapproved"]:q.maximumProviderMicroUSD!==null&&spent+q.maximumProviderMicroUSD>cap?["image_cost_limit"]:[]),...(!process.env.MINIMAX_API_KEY?["provider_not_configured"]:[])];
 if(approval){if(approval.planHash!==planHash||blockers.length||!budget.data||q.maximumProviderMicroUSD===null)return noStoreJson({error:"Quote changed or requires review."},{status:409});return noStoreJson(await enqueueHeldMedia({owner:user,kind:"image",approval,brief,termId:term.id,period:w.index,tariff:budget.data.tariff_version,maximumCost:q.maximumProviderMicroUSD}));}
 return noStoreJson({queueEnabled:queueEnabled&&blockers.length===0,planHash,referenceVerified,referenceGenerationEnabled:false,provider:q.provider,model:q.model,purpose:q.purpose,aspect:q.aspect,remainingImages:remaining,eligibleForReview:blockers.length===0,blockers,dispatchEnabled:false,reserved:false,deliveryEnabled:false});
 }catch{return noStoreJson({error:"Image planning could not be verified."},{status:503})}
}
