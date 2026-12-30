import {supabaseAdmin} from "@/lib/supabase";
import {verifyBusinessEvent,parseBusinessEvent} from "@/lib/b2b-business-delivery";
export const runtime="nodejs",dynamic="force-dynamic";
const reply=(status:number)=>new Response(null,{status,headers:{"Cache-Control":"no-store"}});
export async function POST(req:Request){
 const secret=process.env.RESEND_BUSINESS_WEBHOOK_SECRET?.trim();
 if(process.env.VERCEL_ENV!=="production"||!["https://www.crelavo.com","https://crelavo.com"].includes(new URL(req.url).origin))return reply(403);
 if(process.env.B2B_BUSINESS_WEBHOOK_ENABLED!=="true"||!secret)return reply(503);
 if(Number(req.headers.get("content-length")??0)>65536)return reply(413);
 let args:ReturnType<typeof parseBusinessEvent>;
 try{
  const raw=await req.text();if(Buffer.byteLength(raw)>65536)return reply(413);
  const id=verifyBusinessEvent(raw,req.headers,secret);if(!id)return reply(401);
  args=parseBusinessEvent(raw,id);
 }catch{return reply(400)}
 if(!args)return reply(204);
 try{
  const result=await supabaseAdmin().rpc("record_b2b_business_delivery",args);
  // Acknowledge only after the transaction committed. Resend can retry early arrivals.
  return result.error||result.data!==true?reply(503):reply(204);
 }catch{return reply(503)}
}
