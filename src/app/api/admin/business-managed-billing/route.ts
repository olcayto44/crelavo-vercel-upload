import {flushManagedNotice} from "@/lib/business-managed-notices";
import {z} from "zod";
import {requireAdminPermission} from "@/lib/admin-guard";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
import {supabaseAdmin} from "@/lib/supabase";
import {managedBillingPilotEnabled,reconcileManagedPayment} from "@/lib/business-managed-billing";
export const dynamic="force-dynamic";
export const maxDuration=30;
export async function POST(request:Request){const a=await requireAdminPermission(request,"owner");if(!a.ok)return a.response;if(!managedBillingPilotEnabled())return noStoreJson({error:"Managed billing pilot disabled."},{status:403});const rate=rateLimit({key:"managed-billing-review:"+a.context.email,limit:5,windowMs:60000});if(!rate.allowed)return rateLimitResponse(rate.resetAt);try{const p=z.strictObject({paymentId:z.string().regex(/^pay_[A-Za-z0-9_-]{3,156}$/),membershipId:z.string().regex(/^mem_[A-Za-z0-9_-]{3,156}$/),confirm:z.literal(true)}).safeParse(await request.json());if(!p.success)return noStoreJson({error:"Invalid review input."},{status:400});const r=await supabaseAdmin().from("payment_provider_events").select("event_id").eq("provider","whop").eq("event_type","payment.succeeded").eq("payload->>creativeService","true").eq("payload->>paymentId",p.data.paymentId).eq("payload->>membershipId",p.data.membershipId).limit(1);if(r.error||!r.data?.length)return noStoreJson({error:"Signed payment journal entry required."},{status:409});const result=await reconcileManagedPayment(p.data.paymentId,p.data.membershipId);if(result.activated)await flushManagedNotice("term:"+result.termId+":active");return noStoreJson(result);}catch{return noStoreJson({error:"Activation not confirmed; reconcile before retrying."},{status:409})}}
