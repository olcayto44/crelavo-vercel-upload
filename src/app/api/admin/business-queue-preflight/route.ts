import {z} from "zod";
import {requireAdminPermission} from "@/lib/admin-guard";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
import {supabaseAdmin} from "@/lib/supabase";
import {heldMediaPilotEnabled} from "@/lib/business-held-media";
import {preflightBusinessQueue} from "@/lib/business-queue-preflight";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 const access=await requireAdminPermission(request,"owner");if(!access.ok)return access.response;
 const owner=process.env.CRELAVO_BUSINESS_HELD_QUEUE_CANARY_ID??"";
 if(!owner||!heldMediaPilotEnabled(owner))return noStoreJson({enabled:false,entries:[],dispatchEnabled:false});
 const r=await supabaseAdmin().from("business_media_queue").select("id,kind,state,approved_at").eq("user_id",owner).eq("state","held_for_review").order("approved_at",{ascending:false}).limit(50);
 if(r.error)return noStoreJson({error:"Queue unavailable."},{status:503});
 return noStoreJson({enabled:true,entries:r.data??[],dispatchEnabled:false});
}
export async function POST(request:Request){
 const access=await requireAdminPermission(request,"owner");if(!access.ok)return access.response;
 const owner=process.env.CRELAVO_BUSINESS_HELD_QUEUE_CANARY_ID??"";
 if(!owner||!heldMediaPilotEnabled(owner))return noStoreJson({error:"Queue pilot disabled."},{status:403});
 const rate=rateLimit({key:"business-admin-queue:"+access.context.email,limit:10,windowMs:60000});if(!rate.allowed)return rateLimitResponse(rate.resetAt);
 try{
 const p=z.strictObject({queueId:z.string().uuid()}).safeParse(await request.json());if(!p.success)return noStoreJson({error:"Invalid queue ID."},{status:400});
 return noStoreJson(await preflightBusinessQueue(owner,p.data.queueId));
 }catch(e){const code=e instanceof Error?e.message:"queue_preflight_unavailable";return noStoreJson({error:/^[a-z_]{3,80}$/.test(code)?code:"queue_preflight_unavailable",dispatchEnabled:false},{status:409})}
}
