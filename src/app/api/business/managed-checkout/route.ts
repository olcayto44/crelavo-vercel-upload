import {verifyLivePlan} from "@/lib/business-plan-check";
import {z} from "zod";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
import {managedBillingPilotEnabled,liveBusiness} from "@/lib/business-managed-billing";
import {businessWhopPlanById} from "@/lib/business-whop-plans";
import {prepareBusinessCheckout,createBusinessCheckoutOnce} from "@/lib/business-whop-checkout";
import {readBusinessConfig,businessBudget} from "@/lib/business-sales-config";
export const dynamic="force-dynamic";
export const maxDuration=30;
async function account(request:Request){const token=bearerTokenFromRequest(request);if(!token)return null;const a=await supabaseAdmin().auth.getUser(token);return !a.error&&a.data.user?.email_confirmed_at?a.data.user.id:null;}
function enabled(owner:string){return liveBusiness()||managedBillingPilotEnabled()&&process.env.CRELAVO_BUSINESS_BOUND_ACTIVATION_CANARY_ID===owner}
export async function GET(request:Request){try{const owner=await account(request);if(!owner)return noStoreJson({error:"Verified session required."},{status:401});return noStoreJson({enabled:enabled(owner)});}catch{return noStoreJson({enabled:false},{status:503})}}
export async function POST(request:Request){try{
 const owner=await account(request);if(!owner)return noStoreJson({error:"Verified session required."},{status:401});
 if(!enabled(owner))return noStoreJson({error:"Checkout pilot disabled."},{status:403});
 const rate=rateLimit({key:"managed-checkout:"+owner,limit:3,windowMs:60000});if(!rate.allowed)return rateLimitResponse(rate.resetAt);
 const raw=await request.text();if(raw.length>2000)return noStoreJson({error:"Request too large."},{status:413});
 const p=z.strictObject({planId:z.string().min(8).max(160),bindingId:z.string().uuid(),confirmCheckout:z.literal(true)}).safeParse(JSON.parse(raw));if(!p.success)return noStoreJson({error:"Invalid checkout request."},{status:400});
 const {planId,bindingId}=p.data,mapped=businessWhopPlanById(planId);
 if(!mapped||(!liveBusiness()&&process.env.CRELAVO_BUSINESS_CHECKOUT_APPROVED_PLAN_ID!==planId))return noStoreJson({error:"Exact approved plan required."},{status:403});
 const expected=prepareBusinessCheckout(planId,bindingId),{config}=await readBusinessConfig(),pack=config.packages.find(x=>mapped.startsWith(x.id+"_"));
 if(!pack||businessBudget(pack,mapped.endsWith("_annual")?"annual":"monthly",config.annualDiscount).totalUSD!==expected.price)return noStoreJson({error:"Package price changed."},{status:409});
 const db=supabaseAdmin(),now=new Date().toISOString();
 const active=await db.from("business_creative_terms").select("id").eq("user_id",owner).in("status",["active","suspended","pending_review"]).gt("ends_at",now).limit(1);
 if(active.error||active.data?.length)return noStoreJson({error:"Existing subscription requires review."},{status:409});
 const key=process.env.WHOP_API_KEY??"",pending="pending_"+bindingId;
 if(liveBusiness()&&!(await verifyLivePlan(planId)))return noStoreJson({error:"Plan unavailable. Contact business@crelavo.com."},{status:409});
 const checkout=await createBusinessCheckoutOnce(planId,bindingId,key,async()=>{const r=await db.rpc("business_claim_managed_checkout",{p_user:owner,p_id:bindingId,p_plan:planId});return !r.error&&r.data===true;},fetch);
 const saved=await db.from("business_checkout_bindings").update({checkout_id:checkout.checkoutId}).eq("id",bindingId).eq("user_id",owner).eq("checkout_id",pending).select("id").maybeSingle();
 if(saved.error||saved.data?.id!==bindingId)return noStoreJson({error:"Checkout outcome unconfirmed. Do not create another."},{status:409});
 return noStoreJson({checkoutUrl:checkout.url,activated:false});
 }catch{return noStoreJson({error:"Checkout outcome unconfirmed. Contact support before retrying."},{status:409})}}
