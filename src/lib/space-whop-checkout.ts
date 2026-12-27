import {spaceWhopPlanById} from "./space-whop-plans";
import {spaceSubscriptionQuote} from "./space-design-credit-packs";
import {BUSINESS_WHOP_COMPANY_ID} from "./business-whop-plans";
import {spaceObject as obj} from "./space-whop-payment-proof";
export function prepareSpaceCheckout(planId:string,bindingId:string){
 const plan=spaceWhopPlanById(planId);if(!plan||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(bindingId))throw Error("checkout_plan_unmapped");
 return {plan,bindingId,quote:spaceSubscriptionQuote(plan.pack,plan.billing),body:{mode:"payment",plan_id:planId,metadata:{crelavo_space_binding_id:bindingId},redirect_url:"https://www.crelavo.com/ai-space-design/credits"}};
}
export function verifySpaceCheckoutResponse(raw:unknown,expected:ReturnType<typeof prepareSpaceCheckout>){
 const c=obj(raw),p=obj(c.plan),m=obj(c.metadata),annual=expected.plan.billing==="annual",prices=expected.quote;
 const billing=[p.billing_type,p.plan_type].filter(v=>v!=null);
 if(typeof c.id!=="string"||!/^ch_[A-Za-z0-9_-]{3,156}$/.test(c.id)||c.company_id!==BUSINESS_WHOP_COMPANY_ID||m.crelavo_space_binding_id!==expected.bindingId||p.id!==expected.plan.planId||p.currency!=="usd"||(p.trial_period_days!==0&&p.trial_period_days!==null)||!billing.length||billing.some(x=>x!==(annual?"one_time":"renewal"))||
  (annual?p.billing_period!==null||p.expiration_days!==365||p.initial_price!==prices.totalCents/100||p.renewal_price!==0:p.billing_period!==30||p.expiration_days!==null||p.initial_price!==0||p.renewal_price!==prices.totalCents/100))throw Error("checkout_configuration_mismatch");
 if(typeof c.purchase_url!=="string"||c.purchase_url.length>2048)throw Error("checkout_url_unverified");
 const u=new URL(c.purchase_url,"https://whop.com");
 if(u.origin!=="https://whop.com"||u.username||u.password||u.hash||u.pathname.replace(/\/$/,"")!=="/checkout/"+expected.plan.planId||u.searchParams.getAll("session").length!==1||u.searchParams.get("session")!==c.id)throw Error("checkout_url_unverified");
 return {checkoutId:c.id,url:u.href};
}
export async function createSpaceCheckoutOnce(planId:string,bindingId:string,key:string,claim:()=>Promise<boolean>,transport:typeof fetch=fetch){
 const e=prepareSpaceCheckout(planId,bindingId);
 if(!key.trim()||await claim()!==true)throw Error("checkout_not_claimed");
 const r=await transport("https://api.whop.com/api/v1/checkout_configurations",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json",Accept:"application/json","Api-Version-Date":"2026-11-25"},body:JSON.stringify(e.body),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error("checkout_creation_unconfirmed");
 return verifySpaceCheckoutResponse(await r.json(),e);
}

