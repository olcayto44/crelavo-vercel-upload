import {businessWhopPlans} from "./business-whop-plans";
import {creativePackages} from "./ecommerce-creative-packages";
export function businessCheckoutLinks(){
 const links:Record<string,string>={};
 for(const plan of creativePackages)for(const cycle of ["monthly","annual"] as const){
 const key=(plan.id+"_"+cycle) as keyof typeof businessWhopPlans;
 links[plan.name+"_"+cycle]="/dashboard/business?plan="+businessWhopPlans[key].planId;
 }
 return links;
}