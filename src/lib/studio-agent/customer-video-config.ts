import {liveVideoOrigin} from "./video-live-config";
export const customerVideoTariff="magi2-customer-v1";
// No implicit promotion of owner-only pilot settings into public production.
export function customerVideoWorkerEnabled(env:Record<string,string|undefined>=process.env){
 return env.VERCEL_ENV==="production"&&env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")===liveVideoOrigin&&env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"&&env.CRELAVO_VIDEO_CUSTOMER_WORKER_ENABLED==="1"&&!!env.POYO_API_KEY?.trim()&&/^([a-z0-9-]+\.)+[a-z0-9-]+$/.test(env.CRELAVO_VIDEO_LIVE_RESULT_HOST??"");
}
export function customerVideoDispatchEnabled(env:Record<string,string|undefined>=process.env){
 return customerVideoWorkerEnabled(env)&&env.CRELAVO_MAGI2_RELEASE_ACCEPTED==="1"&&env.CRELAVO_MAGI2_SCHEDULER_READY==="1"&&Boolean((env.CRELAVO_VIDEO_CUSTOMER_WORKER_SECRET||env.CRON_SECRET)?.trim()&&((env.CRELAVO_VIDEO_CUSTOMER_WORKER_SECRET||env.CRON_SECRET)?.trim().length??0)>=24)&&env.CRELAVO_VIDEO_CUSTOMER_DISPATCH_ENABLED==="1";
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

// Explicit read-only acceptance for the two isolated fixtures. Never enables dispatch.
export const isolatedVideoReadOrigin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
export function isolatedVideoReadEnabled(env:Record<string,string|undefined>=process.env){
 return env.VERCEL_ENV!=="production"&&env.RAILWAY_ENVIRONMENT_NAME==="staging"&&env.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE==="1"&&env.CRELAVO_VIDEO_ISOLATED_ACCEPTANCE_PAID==="0"&&env.CRELAVO_VIDEO_ISOLATED_STUDIO_READ_TEST==="1"&&env.MODEL_MEDIA_TEST_DATABASE_URL===isolatedVideoReadOrigin&&env.MODEL_MEDIA_TEST_DATABASE_ORIGIN===isolatedVideoReadOrigin&&env.NEXT_PUBLIC_SUPABASE_URL===isolatedVideoReadOrigin;
}
export async function isolatedVideoReadUser(db:ReturnType<typeof import("../supabase").supabaseAdmin>,user:{id:string;email?:string;app_metadata:Record<string,unknown>}){
 if(!isolatedVideoReadEnabled()||user.app_metadata.crelavo_fixture!=="magi2-two-customer-v1"||![1,2].includes(Number(user.app_metadata.fixture_slot)))return false;
 const r=await db.from("studio_video_isolated_acceptance_slots").select("slot,user_id,dispatch_approved").eq("user_id",user.id).maybeSingle();
 return !r.error&&!!r.data&&r.data.dispatch_approved===false&&r.data.slot===user.app_metadata.fixture_slot&&user.email==="magi2-customer-acceptance-"+r.data.slot+"@example.com";
}
