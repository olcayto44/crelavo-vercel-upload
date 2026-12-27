import {z} from "zod";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
import {liveSpaceLedger,spaceCheckoutReady} from "@/lib/space-managed-billing";
import {createSpaceCheckoutOnce} from "@/lib/space-whop-checkout";
import {spaceWhopPlanById} from "@/lib/space-whop-plans";
import {readSpacePlan} from "@/lib/space-whop-plan-read";
export const dynamic="force-dynamic";
export const maxDuration=45;
async function account(req:Request){const token=bearerTokenFromRequest(req);if(!token)return null;const a=await supabaseAdmin().auth.getUser(token);return !a.error&&a.data.user?.email_confirmed_at?a.data.user.id:null}
export async function GET(req:Request){
 try{const owner=await account(req);if(!owner)return noStoreJson({enabled:false,error:"verified_session_required"},{status:401});
 if(!liveSpaceLedger())return noStoreJson({enabled:false,available:0});
 const r=await supabaseAdmin().rpc("space_billing_balance",{p_user:owner});
 if(r.error||!Number.isSafeInteger(r.data?.available))return noStoreJson({enabled:false,error:"wallet_unconfirmed"},{status:503});
 return noStoreJson({enabled:await spaceCheckoutReady(),available:r.data.available,granted:r.data.granted,reserved:r.data.reserved,captured:r.data.captured,endsAt:r.data.endsAt??null});
 }catch{return noStoreJson({enabled:false,error:"wallet_unconfirmed"},{status:503})}
}
export async function POST(req:Request){
 try{
 const owner=await account(req);if(!owner)return noStoreJson({error:"verified_session_required"},{status:401});
 if(req.headers.get("origin")!==new URL(req.url).origin)return noStoreJson({error:"origin_denied"},{status:403});
 if(!await spaceCheckoutReady())return noStoreJson({error:"checkout_disabled"},{status:403});
 const rate=rateLimit({key:"space-checkout:"+owner,limit:3,windowMs:60000});if(!rate.allowed)return rateLimitResponse(rate.resetAt);
 const raw=await req.text();if(raw.length>2000)return noStoreJson({error:"invalid_request"},{status:413});
 const p=z.strictObject({planId:z.string().min(8).max(160),bindingId:z.string().uuid(),confirmCheckout:z.literal(true)}).safeParse(JSON.parse(raw));if(!p.success)return noStoreJson({error:"invalid_request"},{status:400});
 const {planId,bindingId}=p.data,plan=spaceWhopPlanById(planId),key=process.env.WHOP_API_KEY?.trim();
 if(!plan||!key||!(await readSpacePlan(plan,key)).verified)return noStoreJson({error:"plan_unconfirmed"},{status:409});
 const db=supabaseAdmin();
 const ch=await createSpaceCheckoutOnce(planId,bindingId,key,async()=>{const r=await db.rpc("space_billing_claim_checkout",{p_user:owner,p_binding:bindingId,p_plan:planId});return !r.error&&r.data===true});
 const saved=await db.from("space_billing_bindings").update({checkout_id:ch.checkoutId}).eq("id",bindingId).eq("user_id",owner).is("checkout_id",null).select("id").maybeSingle();
 if(saved.error||saved.data?.id!==bindingId)return noStoreJson({error:"checkout_unconfirmed_contact_support"},{status:409});
 return noStoreJson({checkoutUrl:ch.url,activated:false});
 }catch{return noStoreJson({error:"checkout_unconfirmed_contact_support"},{status:409})}
}
