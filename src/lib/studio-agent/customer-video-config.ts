import {liveVideoOrigin} from "./video-live-config";
export const customerVideoTariff="magi2-customer-v1";
// No implicit promotion of owner-only pilot settings into public production.
export function customerVideoWorkerEnabled(env:Record<string,string|undefined>=process.env){
 return env.VERCEL_ENV==="production"&&env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")===liveVideoOrigin&&env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"&&env.CRELAVO_VIDEO_CUSTOMER_WORKER_ENABLED==="1"&&!!env.POYO_API_KEY?.trim()&&/^([a-z0-9-]+\.)+[a-z0-9-]+$/.test(env.CRELAVO_VIDEO_LIVE_RESULT_HOST??"");
}
export function customerVideoDispatchEnabled(env:Record<string,string|undefined>=process.env){
 return customerVideoWorkerEnabled(env)&&env.CRELAVO_VIDEO_CUSTOMER_DISPATCH_ENABLED==="1";
}

// Admission and recovery use independent switches. During acceptance, only two
// explicitly selected verified fixture accounts may submit customer jobs.
export function customerVideoUserAllowed(userId:string,env:Record<string,string|undefined>=process.env){
 if(!customerVideoDispatchEnabled(env)||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId))return false;
 if(env.CRELAVO_VIDEO_CUSTOMER_PUBLIC_ENABLED==="1")return true;
 const ids=(env.CRELAVO_VIDEO_CUSTOMER_ACCEPTANCE_IDS??"").split(",").map(s=>s.trim()).filter(Boolean);
 return ids.length===2&&new Set(ids).size===2&&ids.every(id=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))&&ids.includes(userId);
}
export function customerVideoReadEnabled(env:Record<string,string|undefined>=process.env){
 return env.VERCEL_ENV==="production"&&env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")===liveVideoOrigin&&env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true";
}
