// Explicit deployment boundary. The existing isolated contract is unchanged.
// Production requires separate operator release, never a client-supplied flag.
const isolated="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const production="https://yahegfagwxvixjnybkaw.supabase.co";
export function videoEditWorkerOrigin(env:Record<string,string|undefined>,lane:"provider"|"billing"){
 if(env.SUPABASE_URL===isolated&&env.VERCEL_ENV!=="production"&&env[lane==="provider"?"STUDIO_VIDEO_EDIT_PROVIDER_TEST_ENABLED":"STUDIO_VIDEO_EDIT_BILLING_TEST_ENABLED"]==="1")return isolated;
 if(env.SUPABASE_URL===production&&env.RAILWAY_ENVIRONMENT_NAME==="production"&&env.CRELAVO_UPSCALE_WORKER_RELEASE==="1"&&env[lane==="provider"?"CRELAVO_UPSCALE_PROVIDER_ENABLED":"CRELAVO_UPSCALE_BILLING_ENABLED"]==="1")return production;
 throw Error("video_edit_worker_disabled");
}
