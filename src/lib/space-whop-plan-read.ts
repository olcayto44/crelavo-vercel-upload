import {inspectSpaceWhopVariant,type SpaceWhopPlan} from "./space-whop-plans";
// Do not return the upstream body, headers, metadata, URLs, or credentials.
type Endpoint="variants"|"plans";
type CheckResult=ReturnType<typeof inspectSpaceWhopVariant>;
type Attempt={endpoint:Endpoint;status:number|null;checks:CheckResult|null};
export async function readSpacePlan(plan:SpaceWhopPlan,key:string,request:typeof fetch=fetch){
 const attempts:Attempt[]=[];
 // Current documented variant API, followed by the already-deployed Business API contract.
 for(const endpoint of ["variants","plans"] as const){
  try{
   const r=await request("https://api.whop.com/api/v1/"+endpoint+"/"+encodeURIComponent(plan.planId),{headers:{Authorization:"Bearer "+key,Accept:"application/json","Api-Version-Date":"2026-11-25"},redirect:"error",signal:AbortSignal.timeout(5000),next:{revalidate:300}});
   if(!r.ok){attempts.push({endpoint,status:r.status,checks:null});continue}
   const checks=inspectSpaceWhopVariant(await r.json(),plan);
   attempts.push({endpoint,status:r.status,checks});
   if(Object.values(checks).every(Boolean))return {verified:true,checkoutEnabled:false as const,attempts};
  }catch{attempts.push({endpoint,status:null,checks:null})}
 }
 return {verified:false,checkoutEnabled:false as const,attempts};
}
