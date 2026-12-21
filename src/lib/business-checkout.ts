// Server only. These fulfillment subscriptions must never reuse credit plan IDs.
import {creativePackages,creativeBudget} from "./ecommerce-creative-packages";

export function businessCheckoutLinks() {
  const links: Record<string,string> = {};
  for (const plan of creativePackages) {
    for (const cycle of ["monthly","annual"] as const) {
      const key=plan.name+"_"+cycle;
      const id=process.env["WHOP_BUSINESS_"+key.toUpperCase()+"_PLAN_ID"]?.trim();
      const expectedCents = Math.round(creativeBudget(plan,cycle).totalUSD*100);
      const configuredCents = process.env["WHOP_BUSINESS_"+key.toUpperCase()+"_PRICE_CENTS"];
      if (configuredCents === String(expectedCents) && id && /^plan_[a-zA-Z0-9]+$/.test(id)) links[key]="https://whop.com/checkout/"+id;
    }
  }
  return links;
}
