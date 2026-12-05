import "server-only";
import {z} from "zod";
import {supabaseAdmin} from "@/lib/supabase";
import {businessWhopPlanById,isBusinessWhopProduct,BUSINESS_WHOP_COMPANY_ID} from "@/lib/business-whop-plans";
import {whopProductForPlanId} from "@/lib/whop";
import {whopLookupPaymentSucceeded} from "@/lib/whop-payment-state";
import {managedBillingPilotEnabled} from "@/lib/business-managed-billing";
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
const cents=(v:unknown)=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&Math.abs(v*100-Math.round(v*100))<0.00001?Math.round(v*100):null;
export function addonProduct(){const id=process.env.CRELAVO_BUSINESS_ADDON_PRODUCT_ID?.trim()??"";return /^prod_[A-Za-z0-9]{5,100}$/.test(id)&&!isBusinessWhopProduct(id)?id:"";}
export function addonPlanAllowed(id:string){return /^plan_[A-Za-z0-9]{5,100}$/.test(id)&&!businessWhopPlanById(id)&&!whopProductForPlanId(id);}
export function addonBillingEnabled(owner:string){return managedBillingPilotEnabled()&&process.env.CRELAVO_BUSINESS_BOUND_ACTIVATION_CANARY_ID===owner&&!!addonProduct()&&!!process.env.WHOP_API_KEY;}
export function addonOrderFromEvent(raw:unknown){const d=obj(raw);const ids=[d,obj(d.payment),obj(d.membership)].map(x=>obj(x.metadata).crelavo_business_addon_id).filter(v=>v!==undefined);return ids.length&&new Set(ids).size===1&&z.string().uuid().safeParse(ids[0]).success?String(ids[0]):"";}
async function whop(path:string,method="GET",body?:unknown){const key=process.env.WHOP_API_KEY?.trim();if(!key)throw Error("provider_key_missing");const r=await fetch("https://api.whop.com/api/v1/"+path,{method,headers:{Authorization:"Bearer "+key,Accept:"application/json","Content-Type":"application/json","Api-Version-Date":"2026-11-25"},...(body?{body:JSON.stringify(body)}:{}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error("provider_request_unconfirmed");return obj(await r.json());}
function planOK(p:Record<string,unknown>,plan:string,product:string,price:number){const company=obj(p.account).id??obj(p.company).id;return p.id===plan&&obj(p.product).id===product&&company===BUSINESS_WHOP_COMPANY_ID&&(p.billing_type??p.plan_type)==="one_time"&&p.currency==="usd"&&cents(p.initial_price)===price&&cents(p.renewal_price)===0&&(p.trial_period_days===0||p.trial_period_days===null)&&p.split_pay_required_payments==null&&p.tax_type==="exclusive"&&p.release_method==="buy_now"&&p.visibility==="hidden";}
export async function createExtraCheckout(owner:string,id:string,version:number){
 if(!addonBillingEnabled(owner))throw Error("addon_payment_disabled");
 const db=supabaseAdmin(),r=await db.from("business_service_addons").select("order_id,user_id,state,cents,plan_id,product_id,quote_expires_at,version").eq("order_id",id).eq("user_id",owner).maybeSingle(),a=r.data;
 if(r.error||!a||a.state!=="quoted"||a.version!==version||!a.plan_id||!addonPlanAllowed(a.plan_id)||a.product_id!==addonProduct()||Date.parse(a.quote_expires_at)<=Date.now())throw Error("addon_quote_unavailable");
 const plan=await whop("variants/"+encodeURIComponent(a.plan_id));if(!planOK(plan,a.plan_id,a.product_id,a.cents))throw Error("addon_provider_plan_mismatch");
 const claim=await db.rpc("business_claim_extra_checkout",{p_user:owner,p_id:id,p_version:version});if(claim.error||claim.data!==true)throw Error("addon_checkout_already_claimed");
 const c=await whop("checkout_configurations","POST",{mode:"payment",plan_id:a.plan_id,metadata:{crelavo_business_addon_id:id},redirect_url:"https://www.crelavo.com/dashboard/business"});
 const checkout=obj(c.plan??c.variant),checkoutId=z.string().regex(/^ch_[A-Za-z0-9_-]{5,157}$/).parse(c.id);
 if(c.company_id!==BUSINESS_WHOP_COMPANY_ID||obj(c.metadata).crelavo_business_addon_id!==id||checkout.id!==a.plan_id||cents(checkout.initial_price)!==a.cents||cents(checkout.renewal_price)!==0)throw Error("addon_checkout_mismatch");
 const url=new URL(String(c.purchase_url??""),"https://whop.com");if(url.origin!=="https://whop.com"||url.username||url.password||url.hash||!url.pathname.endsWith("/checkout/"+a.plan_id)||url.searchParams.get("session")!==checkoutId)throw Error("addon_checkout_url_unverified");
 const saved=await db.from("business_service_addons").update({checkout_id:checkoutId}).eq("order_id",id).eq("user_id",owner).eq("checkout_id","pending_"+id).select("order_id").maybeSingle();if(saved.error||saved.data?.order_id!==id)throw Error("addon_checkout_outcome_unconfirmed");return {checkoutUrl:url.href};
}
export async function reconcileExtraPayment(orderId:string,paymentId:string){
 if(!managedBillingPilotEnabled()||process.env.CRELAVO_BUSINESS_BOUND_ACTIVATION_PAYMENT_ID!==paymentId||!z.string().uuid().safeParse(orderId).success||!/^pay_[A-Za-z0-9_-]{3,156}$/.test(paymentId))return {activated:false,reason:"exact_payment_approval_required"};
 const db=supabaseAdmin(),r=await db.from("business_service_addons").select("*").eq("order_id",orderId).maybeSingle(),a=r.data;
 if(r.error||!a||!addonBillingEnabled(a.user_id)||!a.checkout_id?.startsWith("ch_")||!addonPlanAllowed(a.plan_id??"")||a.product_id!==addonProduct()||!["checkout_pending","paid"].includes(a.state))return {activated:false,reason:"addon_binding_unverified"};
 const u=await db.auth.admin.getUserById(a.user_id),email=u.data.user?.email?.trim().toLowerCase();if(u.error||!email||!u.data.user?.email_confirmed_at)return {activated:false,reason:"account_unverified"};
 const p=await whop("payments/"+encodeURIComponent(paymentId)),plans=[obj(p.plan).id,obj(p.variant).id,p.plan_id,p.variant_id].filter(v=>v!==undefined&&v!==null),companies=[obj(p.company).id,obj(p.account).id].filter(v=>v!==undefined&&v!==null),total=cents(p.total);
 if(p.id!==paymentId||!plans.length||plans.some(x=>x!==a.plan_id)||obj(p.product).id!==a.product_id||!companies.length||companies.some(x=>x!==BUSINESS_WHOP_COMPANY_ID)||obj(p.metadata).crelavo_business_addon_id!==orderId||p.checkout_configuration_id!==a.checkout_id||String(obj(p.user).email??"").trim().toLowerCase()!==email||!whopLookupPaymentSucceeded(p)||p.currency!=="usd"||p.billing_reason!=="one_time"||p.promo_code!==null||cents(p.subtotal)!==a.cents||total===null||total<a.cents||!Array.isArray(p.refunds)||p.refunds.length||!Array.isArray(p.disputes)||p.disputes.length||p.refunded_amount!==0||p.dispute_alerted_at!==null||typeof p.paid_at!=="string"||!Number.isFinite(Date.parse(p.paid_at)))return {activated:false,reason:"addon_payment_proof_mismatch"};
 const result=await db.rpc("business_activate_extra_order",{p_user:a.user_id,p_id:orderId,p_checkout:a.checkout_id,p_plan:a.plan_id,p_product:a.product_id,p_payment:paymentId,p_subtotal:a.cents,p_total:total,p_paid:p.paid_at});
 if(result.error||result.data!=="paid")throw Error("addon_activation_unconfirmed");return {activated:true,reason:"extra_payment_verified"};
}
