import {requireVerifiedRequestUser,supabaseAdmin} from "@/lib/supabase";
import {GET as creditsGet} from "../route";
export const dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
export async function POST(req:Request){
 try{
  const token=req.headers.get("authorization")?.replace(/^Bearer\s+/i,"").trim();
  if(!token)return reply({error:"Authenticated session is required."},401);
  const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
  if(auth.error||!user?.email_confirmed_at)return reply({error:"Verified session required."},401);
  const body=await req.json().catch(()=>null);
  if(!body||typeof body!=="object"||body.user_id&&body.user_id!==user.id)return reply({error:"Invalid request."},400);
  const amount=body.amount,session=body.session,type=body.type??"";
  if(typeof amount!=="number"||!Number.isSafeInteger(amount)||amount<0||amount>100000)return reply({error:"amount must be a credit integer."},400);
  const verified=await requireVerifiedRequestUser(req,user.id);if(!verified.ok)return verified.response;
  if(amount===0){
   const url=new URL(req.url);url.pathname="/api/credits";url.search="user_id="+encodeURIComponent(user.id);
   const res=await creditsGet(new Request(url,{headers:req.headers}));if(!res.ok)return res;
   const w=await res.json();return reply({ok:true,available:w.available,reserved:w.reserved,balance:w.available,credits:w.available,spent:0,skipped:true});
  }
  if(typeof session!=="string"||session.length<1||session.length>180||session!==session.trim()||/[\x00-\x1f\x7f]/.test(session)||typeof type!=="string"||type.length>80||/[\x00-\x1f\x7f]/.test(type))return reply({error:"A stable request session is required."},400);
  const result=await db.rpc("studio_legacy_spend_atomic",{p_user:user.id,p_amount:amount,p_session:session,p_type:type});
  if(result.error||!result.data)return reply({ok:false,error:"Credit spend unconfirmed. Retry only with the same session."},409);
  const w=result.data,payload={available:w.available,reserved:w.reserved,balance:w.available,credits:w.available,spent:w.spent};
  if(w.insufficient===true)return reply({ok:false,error:"Not enough credits.",...payload,needed:amount},402);
  return reply({ok:true,...payload,session,type,idempotent:w.idempotent===true});
 }catch{return reply({ok:false,error:"Credit spend unavailable. Retry only with the same session."},503)}
}
