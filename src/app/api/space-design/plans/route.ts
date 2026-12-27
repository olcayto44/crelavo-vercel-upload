import {spaceWhopPlans} from "@/lib/space-whop-plans";
import {readSpacePlan} from "@/lib/space-whop-plan-read";
// Diagnostics only: sanitized booleans and HTTP status; no customer data or payment mutation.
// Cache the public diagnostic response and provider lookups to avoid a request burst.
export async function GET(){
 const key=process.env.WHOP_API_KEY?.trim();
 const enabled=!!key&&process.env.VERCEL_ENV==="production";
 const result=await Promise.all(Object.entries(spaceWhopPlans).map(async ([id,plan])=>[id,enabled?await readSpacePlan(plan,key!):{verified:false,checkoutEnabled:false,attempts:[]}]));
 return Response.json(Object.fromEntries(result),{headers:{"Cache-Control":enabled?"public, s-maxage=300, stale-while-revalidate=60":"private, no-store"}});
}
