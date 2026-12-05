import {createClient} from "@supabase/supabase-js";
import {z} from "zod";
import {bearerTokenFromRequest} from "@/lib/supabase";
import {rateLimit} from "@/lib/security";
export const runtime="nodejs";export const dynamic="force-dynamic";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",suite="stability-acceptance-20261204-v1",bucket="studio-stability-pilot-private";
const Operation=z.enum(["core","remove_background","erase_object","upscale"]);
const Receipt=z.object({sha256:z.string().regex(/^[a-f0-9]{64}$/),width:z.number().int().min(1).max(4096),height:z.number().int().min(1).max(4096),mime:z.literal("image/png"),provider:z.literal("stability"),providerRequestId:z.string().regex(/^[A-Za-z0-9_-]{8,160}$/)});
export async function GET(request:Request){
 const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex,nofollow"}});
 const e=process.env;
 if(e.VERCEL_ENV!=="preview"||e.VERCEL_GIT_COMMIT_REF!=="feat/studio-live-video-settings-20261129"||e.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"||e.STUDIO_AGENT_TEST_DATABASE_URL!==origin||e.STUDIO_STABILITY_EDITOR_PILOT!=="1")return json({ok:false},404);
 const token=bearerTokenFromRequest(request),key=e.STUDIO_AGENT_TEST_SERVICE_KEY,canary=e.STUDIO_IMAGE_TEST_USER_ID;
 if(!token)return json({ok:false},401);if(!key||!canary)return json({ok:false},503);
 try{
  const db=createClient(origin,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const auth=await db.auth.getUser(token);
  if(auth.error||!auth.data.user||!(auth.data.user.email_confirmed_at||auth.data.user.confirmed_at))return json({ok:false},401);
  if(auth.data.user.id!==canary)return json({ok:false},403);
  if(!rateLimit({key:"stability-fixture-delivery:"+canary,limit:8,windowMs:60000}).allowed)return json({ok:false},429);
  const op=Operation.safeParse(new URL(request.url).searchParams.get("operation"));if(!op.success)return json({ok:false},400);
  const row=await db.from("studio_stability_pilot_receipts").select("state,evidence").eq("suite",suite).eq("operation",op.data).eq("state","artifact_verified").maybeSingle();
  if(row.error||!row.data)return json({ok:false},404);
  const x=row.data.evidence,r=Receipt.safeParse(x?.receipt);
  if(!r.success||x.privateReadback!==true||x.signedReadback!==true||x.customerCreditsChanged!==false||!Number.isSafeInteger(x.bytes)||x.bytes<16||x.bytes>12582912)return json({ok:false},409);
  const path=suite+"/"+op.data+"-"+r.data.sha256+".png";
  if(x.path!==path)return json({ok:false},409);
  const privateBucket=await db.storage.getBucket(bucket);if(privateBucket.error||privateBucket.data.public!==false)return json({ok:false},503);
  const signed=await db.storage.from(bucket).createSignedUrl(path,60);if(signed.error)return json({ok:false},503);
  const u=new URL(signed.data.signedUrl);if(u.origin!==origin||u.pathname!=="/storage/v1/object/sign/"+bucket+"/"+path||!u.searchParams.get("token"))return json({ok:false},503);
  return json({ok:true,fixtureOnly:true,settlementReady:false,dispatchEnabled:false,delivery:{operation:op.data,url:u.href,sha256:r.data.sha256,bytes:x.bytes,mime:r.data.mime,width:r.data.width,height:r.data.height}});
 }catch{return json({ok:false},503);}
}
