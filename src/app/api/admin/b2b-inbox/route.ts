import {createHash} from "node:crypto";
import {requireAdminPermission} from "@/lib/admin-guard";
import {optionalProviderEnv} from "@/lib/providers/env";
import {rateLimit,rateLimitResponse} from "@/lib/security";
import {businessInboxId,validInboxId,normalizeThread,normalizeMessage,replyRecipient} from "@/lib/b2b-inbox";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=30;
const reply=(v:unknown,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"private, no-store"}});
async function auth(req:Request){const a=await requireAdminPermission(req,"owner");return a.ok&&a.context.source==="env-session";}
const base="https://api.resend.com/inboxes/"+businessInboxId+"/threads";
async function provider(path:string,init?:RequestInit){
 const key=optionalProviderEnv("resend");if(!key)throw Error("resend_not_configured");
 const res=await fetch(base+path,{...init,headers:{Authorization:"Bearer "+key,"Content-Type":"application/json",...init?.headers},cache:"no-store",signal:AbortSignal.timeout(12000)});
 if(!res.ok)throw Error("resend_provider_unavailable");
 return await res.json();
}
export async function GET(req:Request){
 if(!await auth(req))return reply({error:"Admin access required."},403);
 const limit=rateLimit({key:"b2b-inbox-read",limit:40,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 try{
 const q=new URL(req.url).searchParams,thread=q.get("thread"),after=q.get("after"),folder=q.get("folder")??"inbox";
 if((thread&&!validInboxId(thread))||(after&&!validInboxId(after))||!["inbox","sent","archive"].includes(folder))return reply({error:"Invalid inbox selection."},400);
 const suffix=thread?"/"+thread+"/emails?limit=40":"?limit=40&folders="+folder;
 const result=await provider(suffix+(after?"&after="+after:""));
 if(result?.object!=="list"||!Array.isArray(result.data)||typeof result.has_more!=="boolean")return reply({error:"Inbox response unavailable."},503);
 const rows=thread?result.data.map(normalizeMessage).filter(Boolean):result.data.map(normalizeThread).filter(Boolean);
 return reply({rows,hasMore:result.has_more,replyRequiresOwnerApproval:true});
 }catch{return reply({error:"Resend inbox could not be read. Verify the existing key has inbox read access."},503);}
}
export async function POST(req:Request){
 if(!await auth(req)||process.env.VERCEL_ENV!=="production"||new URL(req.url).origin!=="https://www.crelavo.com"||req.headers.get("origin")!=="https://www.crelavo.com")return reply({error:"Owner access required."},403);
 const limit=rateLimit({key:"b2b-inbox-reply",limit:5,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 try{
 const raw=await req.text();if(raw.length>14000)return reply({error:"Request too large."},413);
 const b=JSON.parse(raw);
 if(!b||b.confirmSend!==true||!validInboxId(b.thread)||!validInboxId(b.email)||typeof b.recipient!=="string"||typeof b.text!=="string"||!b.text.trim()||b.text.length>10000)return reply({error:"Explicit approval and valid message required."},400);
 const path="/"+b.thread+"/emails/"+b.email;
 const original=await provider(path);
 if(original?.id!==b.email||replyRecipient(original)!==b.recipient)return reply({error:"Reply recipient not verified. Review in Resend."},409);
 const body=b.text.trim(),key="crelavo-b2b-reply-"+createHash("sha256").update(b.thread+":"+b.email+":"+body).digest("hex");
 const result=await provider(path+"/reply",{method:"POST",headers:{"Idempotency-Key":key},body:JSON.stringify({text:body,reply_all:false})});
 if(!result||typeof result.id!=="string")return reply({error:"Reply acceptance not confirmed. Check Resend before retry."},502);
 return reply({accepted:true,id:result.id});
 }catch{return reply({error:"Reply acceptance not confirmed. Check Resend before retry."},503);}
}
