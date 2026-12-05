import {liveVideoOrigin} from "./video-live-config";
export const customerVideoTariff="magi2-customer-v1";
// No implicit promotion of owner-only pilot settings into public production.
export function customerVideoWorkerEnabled(env:Record<string,string|undefined>=process.env){
 return env.VERCEL_ENV==="production"&&env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")===liveVideoOrigin&&env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"&&env.CRELAVO_VIDEO_CUSTOMER_WORKER_ENABLED==="1"&&!!env.POYO_API_KEY?.trim()&&/^([a-z0-9-]+\.)+[a-z0-9-]+$/.test(env.CRELAVO_VIDEO_LIVE_RESULT_HOST??"");
}
export function customerVideoDispatchEnabled(env:Record<string,string|undefined>=process.env){
 return customerVideoWorkerEnabled(env)&&env.CRELAVO_VIDEO_CUSTOMER_DISPATCH_ENABLED==="1";
}
