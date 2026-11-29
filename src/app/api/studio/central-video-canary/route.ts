import {z} from "zod";
import {bearerTokenFromRequest} from "@/lib/supabase";
import {rateLimit} from "@/lib/security";
import {VideoTrim} from "@/lib/studio-agent/verified-video-edit";
import {VideoCanaryDraft} from "@/lib/studio-agent/central-video-canary-plan";
import {centralVideoCanaryEnvironment,canaryVideoQuote,canaryVideoCreate,canaryVideoView,canaryVideoTick,canaryVideoDownload,canaryVideoAnalyze,canaryVideoEdit} from "@/lib/studio-agent/central-video-canary-service";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=120;
const requestSchema=z.discriminatedUnion("action",[z.strictObject({action:z.literal("quote"),draft:VideoCanaryDraft}),z.strictObject({action:z.literal("create"),draft:VideoCanaryDraft,planHash:z.string().regex(/^[a-f0-9]{64}$/),approvedCredits:z.number().int().positive(),confirmProduction:z.literal(true)}),z.strictObject({action:z.literal("tick")}),z.strictObject({action:z.literal("poll")}),z.strictObject({action:z.literal("analyze")}),z.strictObject({action:z.literal("edit"),trim:VideoTrim}),z.strictObject({action:z.literal("download"),download:z.boolean()})]);
const out=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
async function authenticate(req:Request){
 const env=centralVideoCanaryEnvironment();if(!env)return null;
 const token=bearerTokenFromRequest(req);if(!token)return null;
 const r=await env.e.db.auth.getUser(token),user=r.data.user;
 if(r.error||!user||user.id!==env.e.canary||user.is_anonymous||!(user.email_confirmed_at||user.confirmed_at))return null;
 return {env,user:user.id};
}
export async function GET(req:Request){try{const a=await authenticate(req);if(!a)return out({ok:false,code:"isolated_canary_disabled"},403);return out({ok:true,job:await canaryVideoView(a.env,a.user),jobId:a.env.job,maximumMicroUSD:a.env.maximumMicroUSD});}catch{return out({ok:false,code:"canary_unavailable"},503);}}
export async function POST(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin)return out({ok:false,code:"origin"},403);
 try{
 const a=await authenticate(req);if(!a)return out({ok:false,code:"isolated_canary_disabled"},403);
 if(!rateLimit({key:"central-video-canary:"+a.user,limit:12,windowMs:60000}).allowed)return out({ok:false,code:"rate_limit"},429);
 const reader=req.body?.getReader();if(!reader)return out({ok:false,code:"invalid_body"},400);const chunks:Uint8Array[]=[];let size=0;
 try{for(;;){const r=await reader.read();if(r.done)break;size+=r.value.length;if(size>8000){await reader.cancel();return out({ok:false,code:"input_limit"},413)}chunks.push(r.value)}}finally{reader.releaseLock()}
 const p=requestSchema.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));if(!p.success)return out({ok:false,code:"invalid_request"},400);
 const v=p.data;
 if(v.action==="quote")return out({ok:true,plan:await canaryVideoQuote(a.env,a.user,v.draft)});
 if(v.action==="create")return out({ok:true,job:await canaryVideoCreate(a.env,a.user,v.draft,v.planHash,v.approvedCredits)});
 if(v.action==="analyze")return out({ok:true,analysis:await canaryVideoAnalyze(a.env,a.user)});
 if(v.action==="edit")return out({ok:true,edit:await canaryVideoEdit(a.env,a.user,v.trim)});
 if(v.action==="download")return out({ok:true,url:await canaryVideoDownload(a.env,a.user,v.download)});
 return out({ok:true,result:await canaryVideoTick(a.env,a.user,false,v.action==="poll"),job:await canaryVideoView(a.env,a.user)});
 }catch{return out({ok:false,code:"canary_outcome_unconfirmed_check_status"},503)}
}
