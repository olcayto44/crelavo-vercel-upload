export const liveVideoOrigin="https://yahegfagwxvixjnybkaw.supabase.co";
export const liveVideoBucket="studio-video-live-private";
export function liveVideoEnabled(env=process.env){return env.VERCEL_ENV==="production"&&env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")===liveVideoOrigin&&env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"&&env.CRELAVO_VIDEO_LIVE_ENABLED==="1"&&!!env.POYO_API_KEY?.trim()&&!!env.CRELAVO_VIDEO_LIVE_TARIFF_VERSION?.trim()&&!!env.CRELAVO_VIDEO_LIVE_CANARY_ID?.trim()&&!!env.CRELAVO_VIDEO_LIVE_RESULT_HOST?.trim();}
