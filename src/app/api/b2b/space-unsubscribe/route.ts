import {supabaseAdmin} from "@/lib/supabase";
export const runtime="nodejs",dynamic="force-dynamic";
const headers={"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow","Content-Security-Policy":"default-src 'none'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"};
function token(req:Request){
 const t=new URL(req.url).searchParams.get("token");
 return t && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(t)?t:null;
}
export function GET(req:Request){
 if(!token(req))return new Response("Invalid link",{status:400,headers});
 return new Response('<!doctype html><html lang="en"><meta charset="UTF-8"><title>Crelavo Space</title><h1>Crelavo Space Design</h1><form method="post"><button>Unsubscribe / Abonelikten çık</button></form></html>',{headers:{...headers,"Content-Type":"text/html; charset=utf-8"}});
}
export async function POST(req:Request){
 const t=token(req);
 if(!t)return new Response(null,{status:400,headers});
 try{
  const r=await supabaseAdmin().rpc("unsubscribe_b2b_space",{p_token:t});
  if(r.error)throw r.error;
  return new Response("Unsubscribed / Abonelik iptal edildi.",{headers});
 }catch{return new Response("Please retry / Tekrar deneyin.",{status:503,headers});}
}
