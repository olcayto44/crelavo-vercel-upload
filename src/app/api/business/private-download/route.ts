import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
import {createBusinessPrivateDownload,downloadPilotEnabled,downloadRequest} from "@/lib/business-private-download";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=60;
export async function POST(request:Request){
 try{
 const token=bearerTokenFromRequest(request);if(!token)return noStoreJson({error:"Verified session required."},{status:401});
 const auth=await supabaseAdmin().auth.getUser(token);
 if(auth.error||!auth.data.user?.email_confirmed_at)return noStoreJson({error:"Verified session required."},{status:401});
 const owner=auth.data.user.id;
 if(!downloadPilotEnabled(owner))return noStoreJson({error:"Private download pilot is disabled."},{status:403});
 const limit=rateLimit({key:"business-private-download:"+owner,limit:3,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 const raw=await request.text();if(raw.length>1000)return noStoreJson({error:"Request too large."},{status:413});
 const input=downloadRequest.safeParse(JSON.parse(raw));if(!input.success)return noStoreJson({error:"Invalid download request."},{status:400});
 return noStoreJson(await createBusinessPrivateDownload(owner,input.data));
 }catch{return noStoreJson({error:"Private download could not be verified."},{status:409})}
}
