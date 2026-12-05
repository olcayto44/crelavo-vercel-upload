import {z} from "zod";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
import {prepareBusinessCheckout,createBusinessCheckoutOnce} from "@/lib/business-whop-checkout";
import {readBusinessConfig,businessBudget} from "@/lib/business-sales-config";
import {businessWhopPlanById} from "@/lib/business-whop-plans";
export const dynamic="force-dynamic";
export const maxDuration=30;
export async function POST(request:Request){
 try{
 const token=bearerTokenFromRequest(request);if(!token)return noStoreJson({error:"Verified session required."},{status:401});
 const db=supabaseAdmin(),auth=await db.auth.getUser(token),owner=auth.data.user?.id;
 if(auth.error||!owner||!auth.data.user?.email_confirmed_at)return noStoreJson({error:"Verified session required."},{status:401});
 if(process.env.VERCEL_ENV==="production"||process.env.NEXT_PUBLIC_SUPABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||process.env.CRELAVO_BUSINESS_CHECKOUT_TEST_ENABLED!=="1"||process.env.CRELAVO_BUSINESS_CHECKOUT_CANARY_ID!==owner)return noStoreJson({error:"Checkout pilot disabled."},{status:403});
 const limit=rateLimit({key:"business-checkout-test:"+owner,limit:2,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 const p=z.strictObject({planId:z.string().min(8).max(160),bindingId:z.string().uuid(),confirmCheckoutCreation:z.literal(true)}).safeParse(await request.json());
 if(!p.success||p.data.planId!==process.env.CRELAVO_BUSINESS_CHECKOUT_APPROVED_PLAN_ID||p.data.bindingId!==process.env.CRELAVO_BUSINESS_CHECKOUT_APPROVED_BINDING_ID)return noStoreJson({error:"Explicit test checkout approval required."},{status:403});
 const {planId,bindingId}=p.data,key=process.env.WHOP_API_KEY??"",expected=prepareBusinessCheckout(planId,bindingId);
 const mapped=businessWhopPlanById(planId)!;
 const {config}=await readBusinessConfig(),pack=config.packages.find(x=>mapped.startsWith(x.id+"_"));
 if(!pack||businessBudget(pack.price,mapped.endsWith("_annual")?"annual":"monthly",config.annualDiscount).totalUSD!==expected.price)return noStoreJson({error:"Package price changed."},{status:409});
 const pending="pending_"+bindingId;
 const checkout=await createBusinessCheckoutOnce(planId,bindingId,key,async()=>{
 const created=new Date(),expires=new Date(created.getTime()+86400000);
 const r=await db.from("business_checkout_bindings").insert({id:bindingId,user_id:owner,plan_id:planId,checkout_id:pending,created_at:created.toISOString(),expires_at:expires.toISOString()}).select("id").single();
 return !r.error&&r.data?.id===bindingId;
 },fetch);
 const saved=await db.from("business_checkout_bindings").update({checkout_id:checkout.checkoutId}).eq("id",bindingId).eq("user_id",owner).eq("checkout_id",pending).select("id").maybeSingle();
 if(saved.error||saved.data?.id!==bindingId)return noStoreJson({error:"Checkout binding unconfirmed; do not retry."},{status:409});
 return noStoreJson({checkoutUrl:checkout.url,bindingId,activated:false,productionEnabled:false});
 }catch{return noStoreJson({error:"Checkout outcome unconfirmed. Do not retry a new binding before review."},{status:409})}
}
