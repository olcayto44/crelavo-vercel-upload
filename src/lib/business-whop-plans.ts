// Business service plans are deliberately isolated from credit checkout and fulfillment.
export const businessWhopPlans={
 starter_monthly:{planId:"plan_bJ3pFDg6K49hY",productId:"prod_BrcoF5zNkFCrC"},
 starter_annual:{planId:"plan_26ATQkVSUlenu",productId:"prod_BrcoF5zNkFCrC"},
 growth_monthly:{planId:"plan_gtHrUr81qwIy2",productId:"prod_7dR0U8CthYwDg"},
 growth_annual:{planId:"plan_me0Rc49BWjCim",productId:"prod_7dR0U8CthYwDg"},
 premium_monthly:{planId:"plan_YegZdmjoyZN1v",productId:"prod_YYfWWkuq4Yb2W"},
 premium_annual:{planId:"plan_3Dnq4mZwKxMqP",productId:"prod_YYfWWkuq4Yb2W"}
} as const;
export type BusinessWhopKey=keyof typeof businessWhopPlans;
export function businessWhopPlan(key:string){return Object.prototype.hasOwnProperty.call(businessWhopPlans,key)?businessWhopPlans[key as BusinessWhopKey]:undefined}

export const BUSINESS_WHOP_COMPANY_ID="biz_NzUNLBa0iKX4KW";
export function businessWhopPlanById(id:unknown){
 if(typeof id!=="string"||!id)return undefined;
 return (Object.keys(businessWhopPlans) as BusinessWhopKey[]).find(k=>businessWhopPlans[k].planId===id);
}
export function isBusinessWhopProduct(id:unknown){return typeof id==="string"&&Object.values(businessWhopPlans).some(p=>p.productId===id)}

const eventObject=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
export function businessWebhookCatalog(...sources:unknown[]){
 const items=sources.flatMap(source=>{const p=eventObject(source),pay=eventObject(p.payment);return [p,pay,eventObject(p.membership),eventObject(p.member),eventObject(pay.membership),eventObject(pay.member)]});
 const plans=items.flatMap(p=>[eventObject(p.plan).id,eventObject(p.plan).uid,eventObject(p.variant).id,p.plan_id,p.variant_id]);
 const products=items.flatMap(p=>[eventObject(p.product).id,p.product_id]);
 const plan=plans.find(v=>!!businessWhopPlanById(v));
 return {plan:typeof plan==="string"?plan:null,isBusiness:!!plan||products.some(isBusinessWhopProduct),hasCatalog:[...plans,...products].some(v=>typeof v==="string"&&v.trim().length>0)};
}
export function businessProviderCatalogReference(raw:unknown,id:string){
 if(eventObject(raw).id!==id)throw Error("provider_reference_mismatch");
 const catalog=businessWebhookCatalog(raw);
 if(!catalog.hasCatalog)throw Error("provider_catalog_unconfirmed");
 return catalog.isBusiness;
}
export async function resolveBusinessWebhookScope(event:string,catalog:ReturnType<typeof businessWebhookCatalog>,paymentId:string|null,membershipId:string|null,known:(paymentId:string|null,membershipId:string|null)=>Promise<boolean>,provider:(paymentId:string|null,membershipId:string|null)=>Promise<boolean>){
 if(catalog.isBusiness)return true;
 const adverse=["refund.created","dispute.created","payment.failed","membership.deactivated"].includes(event);
 const sparseSuccess=event==="payment.succeeded"&&!catalog.hasCatalog;
 if(!(adverse||sparseSuccess)||(!paymentId&&!membershipId))return false;
 if(await known(paymentId,membershipId))return true;
 return !catalog.hasCatalog&&await provider(paymentId,membershipId);
}
