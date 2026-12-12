import { requireAdminPermission } from "@/lib/admin-guard";
import { supabaseAdmin } from "@/lib/supabase";
import { commissionReviewEvidence } from "@/lib/partner-commission-release";
import { matchesFulfilledPartnerPayment } from "@/lib/partner-paid-attribution";

const allowedPayoutStatuses = ["pending_review", "approved", "rejected", "paid", "manual_margin_review", "no_commission"];

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => ({}));

  const access = await requireAdminPermission(request, "finance", body);
  if (!access.ok) return access.response;

  const payoutStatus = String(body.payout_status ?? body.payoutStatus ?? "").trim();
  const adminNotes = String(body.admin_notes ?? body.adminNotes ?? "").trim();

  if (!allowedPayoutStatuses.includes(payoutStatus)) {
    return Response.json({ error: "Invalid commission payout status." }, { status: 400 });
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return Response.json({ error: "SUPABASE_SERVICE_ROLE_KEY is required to update commission payout status." }, { status: 503 });
  }

  try {
    const db=supabaseAdmin();
    const current=await db.from("partner_commission_ledger").select("id,payout_status,payment_reference,purchase_amount,commission_amount,currency,source,payout_window,partner_code,customer_user_id,customer_email").eq("id",id).maybeSingle();
    if(current.error||!current.data)return Response.json({error:"Commission record unavailable."},{status:404});
    const row=current.data;
    if(["paid","no_commission","rejected"].includes(row.payout_status))return Response.json({error:"Terminal commission records require finance reconciliation; no status change."},{status:409});
    if(payoutStatus==="paid")return Response.json({error:"Paid status requires a separately verified payout receipt. This endpoint never sends money or records an unverified payout."},{status:409});
    if(payoutStatus==="approved"){
      if(!["pending_review","manual_margin_review"].includes(row.payout_status)||row.source!=="whop_webhook"||body.marginReviewed!==true||adminNotes.length<12||!row.customer_user_id)return Response.json({error:"Verify the Whop receipt and explicitly record the net margin review before approval."},{status:409});
      const apiKey=process.env.WHOP_API_KEY?.trim(),ref=row.payment_reference;
      if(!apiKey||!ref||!/^pay_[A-Za-z0-9_-]{3,156}$/.test(ref))return Response.json({error:"Verified Whop reference required."},{status:409});
      const [receipt,account,partner,fulfillment]=await Promise.all([
       fetch("https://api.whop.com/api/v1/payments/"+encodeURIComponent(ref),{headers:{Authorization:"Bearer "+apiKey,Accept:"application/json"},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(5000)}),
       db.auth.admin.getUserById(row.customer_user_id),
       db.from("partner_profiles").select("status,payout_status,email,application_id").eq("partner_code",row.partner_code).maybeSingle(),
       db.from("payment_fulfillments").select("whop_payment_id,user_id,plan_id,amount_usd,credits,kind,status").eq("whop_payment_id",ref).maybeSingle()
      ]);
      if(!receipt.ok||account.error||partner.error||!account.data.user?.email_confirmed_at||account.data.user.email?.toLowerCase()!==row.customer_email.toLowerCase()||!partner.data||partner.data.status!=="live"||partner.data.payout_status!=="verified"||partner.data.email.toLowerCase()===row.customer_email.toLowerCase())return Response.json({error:"Payment owner and verified partner profile are required."},{status:409});
      if(fulfillment.error||!matchesFulfilledPartnerPayment(fulfillment.data,{reference:ref,owner:row.customer_user_id,amount:Number(row.purchase_amount)}))return Response.json({error:"Verified fulfilled credit purchase required before commission approval."},{status:409});
      const payment=await receipt.json();
      const app=await db.from("partner_applications").select("status").eq("id",partner.data.application_id).eq("email",partner.data.email).maybeSingle();
      if(app.error||app.data?.status!=="live"||!commissionReviewEvidence(payment,row))return Response.json({error:"Current payment, refund/dispute evidence, 30-day hold or net proceeds not verified."},{status:409});
    }
    const { data, error } = await db
      .from("partner_commission_ledger")
      .update({
        payout_status: payoutStatus,
        admin_notes: adminNotes || null
      })
      .eq("id", id)
      .eq("payout_status",row.payout_status)
      .select("id,partner_code,customer_email,purchase_category,package_name,purchase_amount,commission_percent,commission_amount,currency,source,payment_reference,payout_status,payout_window,admin_notes,updated_at")
      .single();

    if (error) throw error;

    const eventType = payoutStatus === "approved"
      ? "commission_approved"
      : payoutStatus === "rejected"
        ? "commission_rejected"
        : payoutStatus === "paid"
          ? "commission_approved"
          : "commission_pending";

    await supabaseAdmin()
      .from("partner_referral_events")
      .insert({
        partner_code: data.partner_code,
        event_type: eventType,
        email: data.customer_email,
        ip_address: "manual_admin",
        country: "Unknown",
        city: "Unknown",
        metadata: {
          source: "admin_commission_status_update",
          commissionId: data.id,
          payoutStatus,
          purchaseCategory: data.purchase_category,
          packageName: data.package_name,
          purchaseAmount: data.purchase_amount,
          commissionPercent: data.commission_percent,
          commissionAmount: data.commission_amount
        }
      });

    return Response.json({ commission: data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update commission payout status.";
    return Response.json({ error: message }, { status: 500 });
  }
}
