import {businessWhopPlans} from "@/lib/business-whop-plans";
import {verifyLivePlan} from "@/lib/business-plan-check";
export async function GET(){
 const available=await Promise.all(Object.entries(businessWhopPlans).map(async ([key,p])=>[key,await verifyLivePlan(p.planId)]));
 return Response.json(Object.fromEntries(available),{headers:{"Cache-Control":"public,s-maxage=300"}});
}