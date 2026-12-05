import {z} from "zod";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
import {managedCheckoutPlans,managedBillingLiveEnabled} from "@/lib/business-managed-billing";
import {businessWhopPlanById,businessWhopPlans,BUSINESS_WHOP_COMPANY_ID} from "@/lib/business-whop-plans";
import {whopHostedCheckoutUrl} from "@/lib/whop";
import {prepareBusinessCheckout,createBusinessCheckoutOnce} from "@/lib/business-whop-checkout";
import {creativePackages} from "@/lib/ecommerce-creative-packages";
import {readBusinessConfig,businessBudget} from "@/lib/business-sales-config";
export const dynamic="force-dynamic";
export const maxDuration=30;
async function account(request:Request){const token=bearerTokenFromRequest(request);if(!token)return null;const a=await supabaseAdmin().auth.getUser(token);return !a.error&&a.data.user?.email_confirmed_at&&a.data.user.email?{id:a.data.user.id,email:a.data.user.email}:null;}

export async function GET(request:Request){try{const a=await account(request);if(!a)return noStoreJson({error:"Verified session required."},{status:401});const allowedPlanIds=managedCheckoutPlans(a.id,a.email);return noStoreJson({enabled:allowedPlanIds.length>0,allowedPlanIds});}catch{return noStoreJson({enabled:false},{status:503})}}
export async function POST(request:Request){try{
 const a=await account(request);if(!a)return noStoreJson({error:"Verified session required."},{status:401});const owner=a.id,allowed=managedCheckoutPlans(a.id,a.email);
 if(!allowed.length)return noStoreJson({error:"Checkout pilot disabled."},{status:403});
 const rate=rateLimit({key:"managed-checkout:"+owner,limit:3,windowMs:60000});if(!rate.allowed)return rateLimitResponse(rate.resetAt);
 const raw=await request.text();if(raw.length>2000)return noStoreJson({error:"Request too large."},{status:413});
 const p=z.strictObject({planId:z.string().min(8).max(160),bindingId:z.string().uuid(),confirmCheckout:z.literal(true)}).safeParse(JSON.parse(raw));if(!p.success)return noStoreJson({error:"Invalid checkout request."},{status:400});
 const {planId,bindingId}=p.data,mapped=businessWhopPlanById(planId);
 if(!mapped||!allowed.includes(planId))return noStoreJson({error:"Exact approved plan required."},{status:403});
 const expected=prepareBusinessCheckout(planId,bindingId),{config}=await readBusinessConfig(),pack=config.packages.find(x=>mapped.startsWith(x.id+"_"));
 if(!pack||businessBudget(pack,mapped.endsWith("_annual")?"annual":"monthly",config.annualDiscount).totalUSD!==expected.price)return noStoreJson({error:"Package price changed."},{status:409});
 const db=supabaseAdmin(),now=new Date().toISOString();
 const active=await db.from("business_creative_terms").select("id").eq("user_id",owner).in("status",["active","suspended","pending_review"]).gt("ends_at",now).limit(1);
 if(active.error||active.data?.length)return noStoreJson({error:"Existing subscription requires review."},{status:409});
 if(managedBillingLiveEnabled()){
 const base=creativePackages.find(p=>p.id===pack.id);
 if(!base||["price","images","videos","minSeconds","maxSeconds","brands","ambassadors","revisions"].some(k=>pack[k as keyof typeof pack]!==base[k as keyof typeof base]))return noStoreJson({error:"Package configuration requires review."},{status:409});
 const plan=await fetch("https://api.whop.com/api/v1/variants/"+encodeURIComponent(planId),{headers:{Authorization:"Bearer "+process.env.WHOP_API_KEY,"Api-Version-Date":"2026-11-25"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!plan.ok)return noStoreJson({error:"Payment provider is temporarily unavailable."},{status:503});
 const live=await plan.json();
 if(live.id!==planId||live.product?.id!==businessWhopPlans[mapped].productId||(live.account?.id??live.company?.id)!==BUSINESS_WHOP_COMPANY_ID||live.currency!=="usd"||(live.billing_type??live.plan_type)!=="renewal"||live.billing_period!==expected.days||live.initial_price!==0||typeof live.renewal_price!=="number"||Math.round(live.renewal_price*100)!==Math.round(expected.price*100)||(live.trial_period_days!==0&&live.trial_period_days!==null)||live.tax_type!=="exclusive"||live.release_method!=="buy_now"||live.split_pay_required_payments!=null)return noStoreJson({error:"The payment plan has changed. Please contact support before paying."},{status:409});
 // Reuse the existing Studio hosted Whop checkout. Record a verified-account intent first.
 const now=new Date().toISOString();
 const prev=await db.from("business_checkout_bindings").select("id,plan_id,checkout_id").eq("user_id",owner).is("term_id",null).gt("expires_at",now).limit(2);
 if(prev.error||prev.data.length>1)return noStoreJson({error:"Checkout requires review."},{status:409});
 if(prev.data.length===1){
  const b=prev.data[0];
  if(b.plan_id!==planId||b.checkout_id!=="hosted_"+b.id)return noStoreJson({error:"Existing checkout requires review."},{status:409});
  return noStoreJson({checkoutUrl:whopHostedCheckoutUrl(planId),activated:false});
 }
 const claim=await db.rpc("business_claim_managed_checkout",{p_user:owner,p_id:bindingId,p_plan:planId});
 if(claim.error||claim.data!==true)return noStoreJson({error:"Checkout not available; review existing request."},{status:409});
 const saved=await db.from("business_checkout_bindings").update({checkout_id:"hosted_"+bindingId}).eq("id",bindingId).eq("user_id",owner).eq("checkout_id","pending_"+bindingId).select("id").maybeSingle();
 if(saved.error||saved.data?.id!==bindingId)return noStoreJson({error:"Checkout intent not confirmed."},{status:409});
 return noStoreJson({checkoutUrl:whopHostedCheckoutUrl(planId),activated:false});
 }
 const key=process.env.WHOP_API_KEY??"",pending="pending_"+bindingId;
 const checkout=await createBusinessCheckoutOnce(planId,bindingId,key,async()=>{const r=await db.rpc("business_claim_managed_checkout",{p_user:owner,p_id:bindingId,p_plan:planId});return !r.error&&r.data===true;},fetch);
 const saved=await db.from("business_checkout_bindings").update({checkout_id:checkout.checkoutId}).eq("id",bindingId).eq("user_id",owner).eq("checkout_id",pending).select("id").maybeSingle();
 if(saved.error||saved.data?.id!==bindingId)return noStoreJson({error:"Checkout outcome unconfirmed. Do not create another."},{status:409});
 return noStoreJson({checkoutUrl:checkout.url,activated:false});
 }catch{return noStoreJson({error:"Checkout outcome unconfirmed. Contact support before retrying."},{status:409})}}
