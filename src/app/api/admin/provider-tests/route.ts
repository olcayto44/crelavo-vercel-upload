import {requireAdminPermission} from "@/lib/admin-guard";
import {hasProviderEnv} from "@/lib/providers/env";
import {buildProviderPlan} from "@/lib/provider-plan";
import {checkOrdinaryProviders} from "@/lib/provider-readonly-audit";
export const dynamic="force-dynamic";
const probes=new Set(["openai","gemini","replicate","heygen","elevenlabs","stability","kie","poyo","minimax","fal","runway","shotstack","dataforseo","higgsfield"]);
const configChecks={
 "google-maps":["googleMaps"],maps:["googleMaps"],apify:["apify"],meta:["metaAccessToken","metaAdAccount"],
 whop:["whopApiKey","whopWebhookSecret"],cloudflare:["cloudflareApiToken","cloudflareZoneId"],
 tiktok:["tiktokClientKey","tiktokClientSecret"],youtube:["youtubeClientId","youtubeClientSecret"],
 kling:["kling"],shopify:["shopify","shopifySecret"]
} as const;
const response=(provider:string,ok:boolean,status:string,http=200)=>Response.json({provider,ok,detail:{status,productionVerified:false,generationStarted:false},...(ok?{}:{error:status})},{status:http,headers:{"Cache-Control":"no-store"}});
export async function GET(request:Request){
 const access=await requireAdminPermission(request,"providers");if(!access.ok)return access.response;
 const provider=(new URL(request.url).searchParams.get("provider")||"readiness").toLowerCase();
 try{
  if(probes.has(provider)){
   const [row]=await checkOrdinaryProviders(process.env,fetch,provider);
   return response(provider,["AUTHENTICATED","MODEL_ENDPOINT_OK","PRICE_ENDPOINT_OK","CONFIGURED_ONLY"].includes(row.status),row.status);
  }
  if(provider==="readiness")return response(provider,true,"CONFIGURATION_REVIEW_ONLY");
  if(provider==="video"){const plan=buildProviderPlan().plans.find(item=>item.category==="video");return response(provider,Boolean(plan),plan?"CONFIGURATION_REVIEW_ONLY":"CONFIG_INCOMPLETE");}
  if(provider==="music"||provider==="stable-audio"){const ready=hasProviderEnv("stableAudio")||hasProviderEnv("stability")||hasProviderEnv("mubert");return response("music",ready,ready?"CONFIGURED_ONLY":"KEY_NOT_IN_RUNTIME");}
  if(provider==="indexnow"){const ready=Boolean(process.env.BING_INDEXNOW_KEY?.trim()||process.env.INDEXNOW_KEY?.trim());return response(provider,ready,ready?"CONFIGURED_ONLY":"KEY_NOT_IN_RUNTIME");}
  if(Object.prototype.hasOwnProperty.call(configChecks,provider)){
   const ready=configChecks[provider as keyof typeof configChecks].every(key=>hasProviderEnv(key));
   return response(provider,ready,ready?"CONFIGURED_ONLY":"CONFIG_INCOMPLETE");
  }
  return response("unsupported",false,"UNSUPPORTED_PROVIDER_CHECK",400);
 }catch{return response("provider",false,"PROVIDER_CHECK_UNAVAILABLE",503);}
}
