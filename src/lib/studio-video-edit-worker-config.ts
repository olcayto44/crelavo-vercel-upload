// Explicit deployment boundary. The existing isolated contract is unchanged.
// Production requires separate operator release, never a client-supplied flag.
const isolated="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const production="https://yahegfagwxvixjnybkaw.supabase.co";
// The existing pinned Railway service is in an environment named staging.
// Its paid lane is never inferred from that name: exact infrastructure identity,
// database origin and a separate explicit release flag are required.
export function upscaleProductionWorkerScope(env:Record<string,string|undefined>){
 return env.SUPABASE_URL===production&&env.RAILWAY_PROJECT_ID==="e7b2949f-86f6-4edf-a929-1112959885c9"&&env.RAILWAY_ENVIRONMENT_ID==="7cca3e9d-4f1a-43e2-a005-0d09c5dfed30"&&env.RAILWAY_SERVICE_ID==="6311785c-b34b-487a-a7df-c02d1c31ba5c"&&env.RAILWAY_SERVICE_NAME==="upscale-worker"&&env.CRELAVO_UPSCALE_PINNED_RUNTIME_RELEASE==="1";
}
export function videoEditWorkerOrigin(env:Record<string,string|undefined>,lane:"provider"|"billing"){
 if(env.SUPABASE_URL===isolated&&env.VERCEL_ENV!=="production"&&env[lane==="provider"?"STUDIO_VIDEO_EDIT_PROVIDER_TEST_ENABLED":"STUDIO_VIDEO_EDIT_BILLING_TEST_ENABLED"]==="1")return isolated;
 if(env.SUPABASE_URL===production&&upscaleProductionWorkerScope(env)&&env.CRELAVO_UPSCALE_WORKER_RELEASE==="1"&&env[lane==="provider"?"CRELAVO_UPSCALE_PROVIDER_ENABLED":"CRELAVO_UPSCALE_BILLING_ENABLED"]==="1")return production;
 throw Error("video_edit_worker_disabled");
}
