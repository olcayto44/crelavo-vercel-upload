import {z} from "zod";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
import {heldMediaPilotEnabled} from "@/lib/business-held-media";
export const dynamic="force-dynamic";
async function owner(request:Request){const token=bearerTokenFromRequest(request);if(!token)return null;const auth=await supabaseAdmin().auth.getUser(token);return !auth.error&&auth.data.user?.email_confirmed_at?auth.data.user.id:null}
export async function GET(request:Request){
 try{const user=await owner(request);if(!user)return noStoreJson({error:"Verified session required."},{status:401});if(!heldMediaPilotEnabled(user))return noStoreJson({enabled:false,entries:[],dispatchEnabled:false});
 const r=await supabaseAdmin().from("business_media_queue").select("id,kind,state,approved_at,cancelled_at").eq("user_id",user).order("approved_at",{ascending:false}).limit(50);
 if(r.error)throw Error("queue_unavailable");return noStoreJson({enabled:true,entries:r.data??[],dispatchEnabled:false});
 }catch{return noStoreJson({error:"Queue status unavailable."},{status:503})}
}
export async function POST(request:Request){
 try{const user=await owner(request);if(!user)return noStoreJson({error:"Verified session required."},{status:401});if(!heldMediaPilotEnabled(user))return noStoreJson({error:"Queue pilot disabled."},{status:403});
 const rate=rateLimit({key:"business-queue-cancel:"+user,limit:10,windowMs:60000});if(!rate.allowed)return rateLimitResponse(rate.resetAt);
 const raw=await request.text();if(raw.length>1000)return noStoreJson({error:"Request too large."},{status:413});
 const p=z.strictObject({queueId:z.string().uuid(),confirmCancel:z.literal(true)}).safeParse(JSON.parse(raw));if(!p.success)return noStoreJson({error:"Invalid cancellation."},{status:400});
 const r=await supabaseAdmin().rpc("business_cancel_held_media",{p_user:user,p_queue:p.data.queueId});
 if(r.error||r.data!=="cancelled")return noStoreJson({error:"Cancellation not confirmed. Refresh queue status."},{status:409});
 return noStoreJson({state:"cancelled",dispatchEnabled:false});
 }catch{return noStoreJson({error:"Cancellation outcome unconfirmed."},{status:503})}
}
