import {spaceWhopPlans,verifySpaceWhopVariant} from "@/lib/space-whop-plans";
// Diagnostics only: no checkout URLs, customer data, secret, or payment mutation.
export async function GET(){
 const key=process.env.WHOP_API_KEY?.trim();
 const result=await Promise.all(Object.entries(spaceWhopPlans).map(async ([id,plan])=>{
  let verified=false;
  if(key&&process.env.VERCEL_ENV==="production")try{
   const r=await fetch("https://api.whop.com/api/v1/variants/"+plan.planId,{headers:{Authorization:"Bearer "+key,Accept:"application/json"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(6000)});
   if(r.ok)verified=verifySpaceWhopVariant(await r.json(),plan);
  }catch{}
  return [id,{verified,checkoutEnabled:false}];
 }));
 return Response.json(Object.fromEntries(result),{headers:{"Cache-Control":"private, no-store"}});
}
