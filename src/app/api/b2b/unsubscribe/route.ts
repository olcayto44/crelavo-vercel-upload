import {supabaseAdmin} from "@/lib/supabase";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"no-store","Referrer-Policy":"no-referrer"};
export function GET(){
  return new Response('<!doctype html><meta charset="UTF-8"><title>Crelavo</title><form method="post"><button>Unsubscribe / Abonelikten çık</button></form>',
    {headers:{...headers,"Content-Type":"text/html; charset=utf-8"}});
}
export async function POST(req:Request){
  const token=new URL(req.url).searchParams.get("token");
  if(!token||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(token))return new Response(null,{status:400});
  try{
    const r=await supabaseAdmin().from("b2b_email_consent").update({revoked_at:new Date().toISOString()}).eq("unsubscribe_token",token).is("revoked_at",null);
    if(r.error)throw r.error;
    return new Response("Unsubscribed / Abonelik iptal edildi.",{headers});
  }catch{return new Response("Please retry / Tekrar deneyin.",{status:503,headers});}
}
