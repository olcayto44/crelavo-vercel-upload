// Business service plans are deliberately isolated from credit checkout and fulfillment.
export const businessWhopPlans={
 starter_monthly:{planId:"plan_bJ3pFDg6K49hY",productId:"prod_BrcoF5zNkFCrC"},
 starter_annual:{planId:"plan_26ATQkVSUlenu",productId:"prod_BrcoF5zNkFCrC"},
 growth_monthly:{planId:"plan_gtHrUr81qwIy2",productId:"prod_7dR0U8CthYwDg"},
 growth_annual:{planId:"plan_me0Rc49BWjCim",productId:"prod_7dR0U8CthYwDg"},
 premium_monthly:{planId:"plan_YegZdmjoyZN1v",productId:"prod_YYfWWkuq4Yb2W"},
 premium_annual:{planId:"",productId:"prod_YYfWWkuq4Yb2W"}
} as const;
export type BusinessWhopKey=keyof typeof businessWhopPlans;
export function businessWhopPlan(key:string){return Object.prototype.hasOwnProperty.call(businessWhopPlans,key)?businessWhopPlans[key as BusinessWhopKey]:undefined}
