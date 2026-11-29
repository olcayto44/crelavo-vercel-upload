import {bearerTokenFromRequest} from "@/lib/supabase";
import {stageEnvironment,stageEnabled,stageEditEnabled} from "@/lib/studio-agent/stage-environment";
import {centralCategoryInventory} from "@/lib/studio-agent/central-category-contract";
import {centralWebsiteAdapterEnabled} from "@/lib/studio-agent/production-adapter";
import {websitePaidProductionEnabled,websitePaidLiveAccountAllowed} from "@/lib/assistant-work/website-paid-production";
import {rateLimit} from "@/lib/security";
export const runtime="nodejs";export const dynamic="force-dynamic";
const out=(v:unknown,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
export async function GET(req:Request){
 try{
 const env=stageEnvironment(),token=bearerTokenFromRequest(req);if(!env||!token)return out({ok:false,code:"verified_session_required"},401);
 const a=await env.db.auth.getUser(token),u=a.data.user;if(a.error||!u?.id||u.is_anonymous||!(u.email_confirmed_at||u.confirmed_at)||env.scope==="isolated"&&env.canary!==u.id)return out({ok:false,code:"verified_session_required"},401);
 if(!rateLimit({key:"central-capabilities:"+u.id,limit:20,windowMs:60000}).allowed)return out({ok:false,code:"rate_limit"},429);
 const website=env.scope==="production"&&centralWebsiteAdapterEnabled()&&websitePaidProductionEnabled()&&await websitePaidLiveAccountAllowed(u.id);
 const image=stageEnabled(env,u.id),edit=stageEditEnabled(env,u.id);
 const categories=centralCategoryInventory().map(c=>({...c,operations:c.operations.map(o=>({...o,existingAccountGate:o.adapter==="website"?website:o.adapter==="staged_image"?(o.operation==="image_edit"?edit:image):false}))}));
 return out({ok:true,scope:env.scope,readOnly:true,categories,publicReleaseVerified:false});
 }catch{return out({ok:false,code:"capabilities_unavailable"},503)}
}
