import {z} from "zod";
import {businessWhopPlanById,businessWhopPlans,BUSINESS_WHOP_COMPANY_ID} from "./business-whop-plans";
import {creativePackages,creativeBudget} from "./ecommerce-creative-packages";
export function prepareBusinessCheckout(planId:string,bindingId:string){
 const key=businessWhopPlanById(planId);if(!key||!businessWhopPlans[key].planId||!z.string().uuid().safeParse(bindingId).success)throw Error("checkout_plan_unmapped");
 const [packageId,billing]=key.split("_") as [typeof creativePackages[number]["id"],"monthly"|"annual"];
 const pack=creativePackages.find(p=>p.id===packageId)!;
 return {planId,bindingId,price:creativeBudget(pack,billing).totalUSD,days:key.endsWith("_annual")?365:30,body:{mode:"payment",plan_id:planId,metadata:{crelavo_business_binding_id:bindingId},redirect_url:"https://www.crelavo.com/dashboard/business"}};
}
export function verifyBusinessCheckoutResponse(raw:unknown,expected:ReturnType<typeof prepareBusinessCheckout>){
 const c=z.object({id:z.string().regex(/^ch_[A-Za-z0-9_-]{5,157}$/),company_id:z.literal(BUSINESS_WHOP_COMPANY_ID),metadata:z.object({crelavo_business_binding_id:z.string()}),plan:z.object({id:z.string(),billing_period:z.number(),initial_price:z.number(),renewal_price:z.number(),trial_period_days:z.number().nullable()}),purchase_url:z.string().max(2048)}).parse(raw);
 if(c.metadata.crelavo_business_binding_id!==expected.bindingId||c.plan.id!==expected.planId||c.plan.billing_period!==expected.days||c.plan.initial_price!==0||Math.round(c.plan.renewal_price*100)!==Math.round(expected.price*100)||(c.plan.trial_period_days!==null&&c.plan.trial_period_days!==0))throw Error("checkout_configuration_mismatch");
 const u=new URL(c.purchase_url,"https://whop.com");
 if(u.origin!=="https://whop.com"||u.username||u.password||u.hash||u.pathname.replace(/\/$/,"")!=="/checkout/"+expected.planId||u.searchParams.get("session")!==c.id)throw Error("checkout_url_unverified");
 return {checkoutId:c.id,url:u.href};
}
// Only the approved server worker calls this with a durable, once-only creation claim.
export async function createBusinessCheckoutOnce(planId:string,bindingId:string,key:string,claim:()=>Promise<boolean>,transport:typeof fetch){
 const expected=prepareBusinessCheckout(planId,bindingId);
 if(!key.trim()||await claim()!==true)throw Error("checkout_creation_not_claimed");
 const response=await transport("https://api.whop.com/api/v1/checkout_configurations",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json",Accept:"application/json","Api-Version-Date":"2026-11-25"},body:JSON.stringify(expected.body),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error("checkout_creation_unconfirmed");
 return verifyBusinessCheckoutResponse(await response.json(),expected);
}
