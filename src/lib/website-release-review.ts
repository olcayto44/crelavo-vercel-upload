// Read-only deployment readiness: no render, invoice or settlement claim.
const modelIds=["gpt-6.1-terra","gpt-image-2.6-flare"] as const;
export async function reviewWebsiteModelAccess(env:Record<string,string|undefined>,transport:typeof fetch=fetch){
 const key=env.OPENAI_API_KEY?.trim();
 return Promise.all(modelIds.map(async model=>{
  const result=(status:string)=>({model,status,productionVerified:false});
  if(!key)return result("KEY_NOT_IN_RUNTIME");
  try{
   const r=await transport("https://api.openai.com/v1/models/"+model,{method:"GET",headers:{Authorization:"Bearer "+key,Accept:"application/json"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
   if(!r.ok)return result("HTTP_"+r.status);
   const d=await r.json();return result(d?.id===model?"METADATA_VERIFIED":"RESPONSE_UNVERIFIED");
  }catch{return result("UNREACHABLE")}
 }));
}
export function websiteReleaseFlags(env:Record<string,string|undefined>){
 return {environment:env.VERCEL_ENV??"unknown",atomicSwitch:env.CRELAVO_WEBSITE_ATOMIC_PAID_ENABLED==="true",commercialSwitch:env.CRELAVO_WEBSITE_COMMERCIAL_ACCEPTED==="true",publicSwitch:env.CRELAVO_WEBSITE_PUBLIC_PAID_ENABLED==="true",heroSwitch:env.CRELAVO_WEBSITE_AI_HERO_ENABLED==="true",pageImageSwitch:env.CRELAVO_WEBSITE_AI_PAGE_BATCH_ENABLED==="true",isolatedPreview:env.STUDIO_AGENT_ISOLATED_PREVIEW==="true",acceptanceVerified:false};
}
