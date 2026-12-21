// Server only. These fulfillment subscriptions must never reuse credit plan IDs.
import {plans} from "./b2b-package-mail";

export function businessCheckoutLinks() {
  const links: Record<string,string> = {};
  for (const plan of plans) {
    for (const cycle of ["monthly","annual"]) {
      const key=plan.name+"_"+cycle;
      const id=process.env["WHOP_BUSINESS_"+key.toUpperCase()+"_PLAN_ID"]?.trim();
      if (id && /^plan_[a-zA-Z0-9]+$/.test(id)) links[key]="https://whop.com/checkout/"+id;
    }
  }
  return links;
}
