import { bearerTokenFromRequest, supabaseAdmin } from "@/lib/supabase";
import { whopPlanIds } from "@/lib/whop";
import { buildVerifiedReturnAttribution } from "@/lib/whop-return-ad-attribution";
import { validateGoogleAdsPurchase } from "@/lib/google-ads-data-manager";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (result:string,status=200) => Response.json({result},{status,headers:{"Cache-Control":"no-store"}});

export async function POST(request: Request) {
  // Customer-provided click metadata is not sufficient proof of attribution.
  // Keep this experimental provider call disabled pending server-side checkout correlation.
  if (process.env.CRELAVO_ENABLE_RETURN_AD_VALIDATION !== "1") return reply("validation_disabled",503);
  // Validation only. No billing, credit changes or real conversion ingestion.
  if (!bearerTokenFromRequest(request)) return reply("session_required",401);
  try {
    const raw = await request.text();
    if (raw.length > 4096) return reply("invalid_request",400);
    const body = JSON.parse(raw);
    if (!body || body.consent !== true || typeof body.paymentId !== "string" || !/^pay_[A-Za-z0-9_-]{1,120}$/.test(body.paymentId)) return reply("invalid_request",400);
    const {data,error} = await supabaseAdmin().auth.getUser(bearerTokenFromRequest(request));
    const user = data?.user;
    if (error || !user?.email || !user.email_confirmed_at) return reply("session_required",401);
    const key = (process.env.WHOP_API_KEY ?? "").trim().replace(/^Bearer\s+/i,"");
    const credential = process.env.GA4_SERVICE_ACCOUNT_JSON;
    if (!key || !credential) return reply("not_configured",503);
    const response = await fetch("https://api.whop.com/api/v1/payments/"+encodeURIComponent(body.paymentId),{
      headers:{Authorization:"Bearer "+key,Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(8000)
    });
    if (!response.ok) return reply("not_verified",403);
    const payment = await response.json();
    const allowedPlanIds = Object.values(whopPlanIds).flatMap(plans=>Object.values(plans)).filter((x):x is string=>typeof x==="string");
    const purchase = buildVerifiedReturnAttribution({payment,paymentId:body.paymentId,verifiedUserEmail:user.email,allowedPlanIds,click:body.click,consent:body.consent});
    if (!purchase) return reply("not_verified",403);
    const ledger = supabaseAdmin().from("payment_provider_events");
    const eventId = "7748579258:" + purchase.transactionId;
    const provider = "google_ads_validation";
    // The existing primary key (provider,event_id) guarantees one durable
    // validation record across browsers. No click ID, email or token is stored.
    const {data:existing,error:readError} = await ledger.select("event_type").eq("provider",provider).eq("event_id",eventId).maybeSingle();
    if (readError) return reply("ledger_unavailable",503);
    if (existing?.event_type === "validated_only") return reply("validated_only");
    const validated = await validateGoogleAdsPurchase(purchase,{serviceAccountJson:credential,customerId:"7752226156",conversionActionId:"7748579258"});
    if (validated.warningCount) return reply("validated_with_warnings");
    const {error:writeError} = await ledger.upsert({
      provider,event_id:eventId,event_type:"validated_only",user_id:null,
      payload:{paymentId:purchase.transactionId,amount:purchase.valueUsd,currency:"USD",paidAt:purchase.eventTimestamp,validateOnly:true}
    },{onConflict:"provider,event_id",ignoreDuplicates:true});
    if (writeError) return reply("ledger_unavailable",503);
    return reply("validated_only");
  } catch {
    return reply("validation_failed",502);
  }
}
