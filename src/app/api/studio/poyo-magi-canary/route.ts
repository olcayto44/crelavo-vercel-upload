import {assertPoyoFfmpegAvailable} from "@/lib/studio-agent/poyo-ffmpeg-runtime";
import {z} from "zod";
import {bearerTokenFromRequest} from "@/lib/supabase";
import {rateLimit} from "@/lib/security";
import {PoyoMagiCanaryDraft} from "@/lib/studio-agent/poyo-magi-canary-plan";
import {poyoCanaryEnvironment,poyoQuote,poyoCreate,poyoView,poyoTick,poyoDownload,poyoRecoverDelivery,poyoContinuityFrame} from "@/lib/studio-agent/poyo-magi-canary-service";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=120;
const schema=z.discriminatedUnion("action",[
 z.strictObject({action:z.literal("quote"),draft:PoyoMagiCanaryDraft}),
 z.strictObject({action:z.literal("create"),draft:PoyoMagiCanaryDraft,planHash:z.string().regex(/^[a-f0-9]{64}$/),approvedCredits:z.number().int().positive(),confirmProduction:z.literal(true)}),
 z.strictObject({action:z.literal("tick")}),z.strictObject({action:z.literal("poll")}),z.strictObject({action:z.literal("recover")}),
 z.strictObject({action:z.literal("download"),download:z.boolean()}),z.strictObject({action:z.literal("last_frame")})
]);
const out=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
async function auth(req:Request){
 const env=poyoCanaryEnvironment(),token=bearerTokenFromRequest(req);if(!env||!token)return null;
 const r=await env.e.db.auth.getUser(token),u=r.data.user;
 if(r.error||!u||u.id!==env.owner||u.is_anonymous||!(u.email_confirmed_at||u.confirmed_at))return null;
 return {env,user:u.id};
}
export async function GET(req:Request){
 // A preview-only, read-only probe: no DB access, provider request, or job mutation.
 if(new URL(req.url).searchParams.get("preflight")==="ffmpeg"){
  if(process.env.VERCEL_ENV!=="preview")return out({ok:false},404);
  try{assertPoyoFfmpegAvailable();return out({ok:true,ffmpegExecutable:true});}
  catch{return out({ok:false,ffmpegExecutable:false},503);}
 }
 try{const a=await auth(req);if(!a)return out({ok:false,code:"isolated_poyo_disabled"},403);return out({ok:true,jobId:a.env.job,maximumMicroUSD:a.env.maximumMicroUSD,job:await poyoView(a.env,a.user)});}catch{return out({ok:false,code:"poyo_unavailable"},503);}}
export async function POST(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin)return out({ok:false,code:"origin"},403);
 try{
  const a=await auth(req);if(!a)return out({ok:false,code:"isolated_poyo_disabled"},403);
  if(!rateLimit({key:"poyo-canary:"+a.user,limit:12,windowMs:60000}).allowed)return out({ok:false,code:"rate_limit"},429);
  const reader=req.body?.getReader();if(!reader)return out({ok:false,code:"invalid_body"},400);
  let size=0;const chunks:Uint8Array[]=[];
  try{for(;;){const r=await reader.read();if(r.done)break;size+=r.value.length;if(size>64000){await reader.cancel();return out({ok:false,code:"input_limit"},413)}chunks.push(r.value)}}finally{reader.releaseLock()}
  const parsed=schema.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));if(!parsed.success)return out({ok:false,code:"invalid_request"},400);
  const v=parsed.data,{env,user}=a;
  if(v.action==="quote")return out({ok:true,plan:await poyoQuote(env,user,v.draft)});
  if(v.action==="create")return out({ok:true,job:await poyoCreate(env,user,v.draft,v.planHash,v.approvedCredits)});
  if(v.action==="recover")return out({ok:true,result:await poyoRecoverDelivery(env,user),job:await poyoView(env,user)});
  if(v.action==="last_frame"){const frame=await poyoContinuityFrame(env,user);return out({ok:true,frame:{mime:"image/jpeg",base64:frame.bytes.toString("base64"),width:frame.width,height:frame.height}});}
  if(v.action==="download")return out({ok:true,url:await poyoDownload(env,user,v.download)});
  return out({ok:true,result:await poyoTick(env,user,v.action==="poll"),job:await poyoView(env,user)});
 }catch(err){
 const reason=err instanceof Error?err.message:"";
 const allowed=["poyo_preflight_ffmpeg_unavailable","poyo_preflight_private_storage_unavailable","quote_changed","step_unavailable"];
 const code=allowed.includes(reason)?reason:"poyo_outcome_unconfirmed_check_status";
 console.warn("[poyo-canary]",code);
 return out({ok:false,code},503)
}
}
