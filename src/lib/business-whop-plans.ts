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
