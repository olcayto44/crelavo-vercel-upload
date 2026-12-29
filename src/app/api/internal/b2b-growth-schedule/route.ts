import {timingSafeEqual} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=30;
// Read-only diagnostic: never registered as a cron, never calls a sender.
export async function GET(req:Request){
 const secret=process.env.CRON_SECRET?.trim(),actual=req.headers.get("authorization")??"",want="Bearer "+secret;
 if(!secret||secret.length<24||Buffer.byteLength(want)!==Buffer.byteLength(actual)||!timingSafeEqual(Buffer.from(want),Buffer.from(actual)))return Response.json({ok:false},{status:401});
 if(process.env.VERCEL_ENV!=="production"||!["https://www.crelavo.com","https://crelavo.com"].includes(new URL(req.url).origin))return Response.json({ok:false},{status:403});
 if(process.env.B2B_SHARED_CAPACITY_ENABLED!=="true")return Response.json({skipped:"disabled",readOnly:true});
 try{
  const db=supabaseAdmin(),result=await db.rpc("b2b_growth_schedule_snapshot");
  if(result.error||!Array.isArray(result.data)||result.data.length!==8)return Response.json({ok:false},{status:503});
  return Response.json({readOnly:true,preliminary:true,markets:result.data},{headers:{"Cache-Control":"no-store"}});
 }catch{return Response.json({ok:false},{status:503});}
}
