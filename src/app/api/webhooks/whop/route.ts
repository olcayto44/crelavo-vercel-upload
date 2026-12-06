import {retrieveVerifiedWhopReceipt,verifiedReceiptEmail} from "@/lib/whop-verified-receipt";
import {whopPaymentVariantId,whopPaymentAccountMatches} from "@/lib/whop-payment-state";
import {decideWhopCreditPayment} from "@/lib/whop-credit-payment-policy";
import {addonOrderFromEvent,addonProduct,reconcileExtraPayment} from "@/lib/business-extra-billing";
import {flushManagedNotice} from "@/lib/business-managed-notices";
import {reconcileManagedPayment,holdManagedAdverseEvent} from "@/lib/business-managed-billing";
import {classifyBusinessEvent} from "@/lib/business-whop-event";
import {whopAtomicPurchaseEnabled,commitVerifiedWhopPurchase} from "@/lib/studio-agent/whop-atomic-purchase";
import {findWhopLegacyPurchase} from "@/lib/whop-legacy-purchase";
import {whopPaymentHasReversal,whopCreditFulfillment,whopOriginalPaymentId,whopSubscriptionExpiryAllowed} from "@/lib/whop-payment-state";
import {recordWhopReversalNotice,whopReversalNoticeExists} from "@/lib/whop-reversal-notice";
import {applyVerifiedWhopRefund} from "@/lib/whop-refund";
import crypto from "node:crypto";
import { sendPaidAdConversions } from "@/lib/ad-conversions";
import { applyCreditPurchaseToBuckets, clearSubscriptionCreditBuckets } from "@/lib/credit-rollover";
import { findPaymentProduct } from "@/lib/data";
import { sendAdminPaymentNotificationEmail, sendBillingFailureEmail, sendCreditActivationEmail, sendPaymentReceiptEmail } from "@/lib/payment-email";
import { business12000LaunchAffiliateCampaign, calculatePartnerCommission, normalizePartnerCode } from "@/lib/partner-program";
import { supabaseAdmin } from "@/lib/supabase";
import { whopProductForPlanId } from "@/lib/whop";
import { buildWhopCreditReconciliation } from "@/lib/whop-reconciliation";
import { previewLimitForPlan } from "@/lib/billing-entitlements";
import { recordWhopAnalytics } from "@/lib/whop-analytics";
import { recordCreditLedger, recordPaymentFulfillment } from "@/lib/admin-operations";

type WhopObject = Record<string, unknown>;

type Product = NonNullable<ReturnType<typeof findPaymentProduct>>;

function clean(value: unknown) {
  return String(value ?? "").trim();
}

function nestedObject(source: WhopObject, key: string) {
  const value = source[key];
  return value && typeof value === "object" && !Array.isArray(value) ? value as WhopObject : {};
}

function nestedString(source: WhopObject, path: string[]) {
  let current: unknown = source;
  for (const key of path) {
    if (!current || typeof current !== "object" || Array.isArray(current)) return "";
    current = (current as WhopObject)[key];
  }
  return clean(current);
}

function firstString(...values: unknown[]) {
  for (const value of values) {
    const candidate = clean(value);
    if (candidate) return candidate;
  }
  return "";
}

function numericAmount(value: unknown) {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? amount : null;
}

function amountMatchesUsd(amount: number | null, expectedUsd: number | undefined) {
  if (amount === null || typeof expectedUsd !== "number") return false;
  return amount === expectedUsd || amount === expectedUsd * 100;
}

function displayAmountInCents(amount: number | null) {
  if (amount === null) return null;
  return amount < 1000 ? Math.round(amount * 100) : Math.round(amount);
}

function normalizeBase64(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padding = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  return `${normalized}${padding}`;
}

function webhookSecretCandidates(secret: string) {
  const trimmed = secret.trim().replace(/^['\"]|['\"]$/g, "");
  const withoutPrefix = trimmed.startsWith("whsec_") ? trimmed.slice("whsec_".length) : trimmed;
  const candidates: Buffer[] = [];

  for (const value of [withoutPrefix, trimmed]) {
    if (!value) continue;
    try {
      const decoded = Buffer.from(normalizeBase64(value), "base64");
      if (decoded.length) candidates.push(decoded);
    } catch {
      // Ignore malformed base64 variants and keep the raw secret fallback below.
    }
  }

  candidates.push(Buffer.from(trimmed, "utf8"));
  return candidates;
}

function signatureCandidates(signatureHeader: string) {
  return signatureHeader
    .split(" ")
    .flatMap((part) => part.split(","))
    .map((part) => part.trim())
    .filter(Boolean)
    .filter((part) => part !== "v1");
}

function signatureBuffer(signature: string) {
  try {
    return Buffer.from(normalizeBase64(signature), "base64");
  } catch {
    return Buffer.alloc(0);
  }
}

function verifyWhopWebhook(body: string, request: Request) {
  const webhookId = request.headers.get("webhook-id");
  const webhookTimestamp = request.headers.get("webhook-timestamp");
  const webhookSignature = request.headers.get("webhook-signature");
  const secret = process.env.WHOP_WEBHOOK_SECRET;

  if (!webhookId || !webhookTimestamp || !webhookSignature || !secret) return false;

  const timestamp = Number(webhookTimestamp);
  if (!Number.isFinite(timestamp)) return false;
  const ageSeconds = Math.abs(Date.now() / 1000 - timestamp);
  if (ageSeconds > 60 * 5) return false;

  const signedContent = `${webhookId}.${webhookTimestamp}.${body}`;
  const signatures = signatureCandidates(webhookSignature.replace(/^v1,/, ""));

  for (const secretCandidate of webhookSecretCandidates(secret)) {
    const expected = crypto.createHmac("sha256", secretCandidate).update(signedContent).digest();
    for (const candidate of signatures) {
      const provided = signatureBuffer(candidate);
      if (provided.length === expected.length && crypto.timingSafeEqual(provided, expected)) return true;
    }
  }

  return false;
}

function eventType(payload: WhopObject) {
  return firstString(payload.type, payload.event, nestedString(payload, ["meta", "event_type"]));
}

function eventData(payload: WhopObject) {
  const data = nestedObject(payload, "data");
  const object = nestedObject(data, "object");
  return Object.keys(object).length ? object : data;
}

function paymentFromPayload(payload: WhopObject) {
  const data = eventData(payload);
  const payment = nestedObject(data, "payment");
  return Object.keys(payment).length ? payment : data;
}

function paymentUser(payment: WhopObject) {
  return nestedObject(payment, "user");
}

function paymentMembership(payment: WhopObject) {
  return nestedObject(payment, "membership");
}

function paymentPlan(payment: WhopObject) {
  return nestedObject(payment, "plan");
}

function productTitle(payment: WhopObject) {
  return nestedString(payment, ["product", "title"]);
}

function paymentId(payment: WhopObject) {
  return firstString(payment.id, payment.payment_id, payment.receipt_id);
}

function paymentAmount(payment: WhopObject) {
  return numericAmount(payment.usd_total ?? payment.total ?? payment.amount_total ?? payment.amount);
}

function paymentCurrency(payment: WhopObject) {
  return firstString(payment.currency, "usd").toLowerCase();
}

function paymentStatus(payment: WhopObject) {
  return firstString(payment.status, payment.substatus);
}

function paymentSubstatus(payment: WhopObject) {
  return firstString(payment.substatus);
}

function paymentBillingReason(payment: WhopObject) {
  return firstString(payment.billing_reason, payment.billingReason);
}

function planIdFromPayment(payment: WhopObject) {
  return whopPaymentVariantId(payment);
}

function customerEmail(payment: WhopObject) {
  return verifiedReceiptEmail(payment);
}

function providerCustomerId(payment: WhopObject) {
  const customer = nestedObject(payment, "customer");
  return firstString(customer.id, payment.customer_id, payment.customerId, payment.user_id);
}

function updatePaymentUrl(payment: WhopObject) {
  return firstString(payment.update_payment_url, payment.updatePaymentUrl, nestedString(payment, ["customer", "update_payment_url"]), nestedString(payment, ["membership", "manage_url"]));
}

function customerName(payment: WhopObject) {
  const user = paymentUser(payment);
  return firstString(user.name, payment.name, payment.customer_name);
}

function membershipId(payment: WhopObject) {
  const membership = paymentMembership(payment);
  return firstString(membership.id, payment.membership_id, nestedString(payment, ["member", "id"]));
}

function membershipStatus(payment: WhopObject) {
  return firstString(paymentMembership(payment).status, payment.membership_status);
}

function paymentTrackingValue(payment: WhopObject, key: string) {
  const metadata = nestedObject(payment, "metadata");
  const customFields = nestedObject(payment, "custom_fields");
  const checkout = nestedObject(payment, "checkout");
  const checkoutMetadata = nestedObject(checkout, "metadata");
  const membership = paymentMembership(payment);
  const membershipMetadata = nestedObject(membership, "metadata");
  return firstString(payment[key], metadata[key], customFields[key], checkoutMetadata[key], membershipMetadata[key]);
}

function paymentCampaign(payment: WhopObject) {
  return firstString(paymentTrackingValue(payment, "campaign"), paymentTrackingValue(payment, "utmCampaign"), paymentTrackingValue(payment, "utm_campaign"));
}

function paymentPartnerCode(payment: WhopObject) {
  const metadata = nestedObject(payment, "metadata");
  const customFields = nestedObject(payment, "custom_fields");
  const checkout = nestedObject(payment, "checkout");
  const checkoutMetadata = nestedObject(checkout, "metadata");
  const membership = paymentMembership(payment);
  const membershipMetadata = nestedObject(membership, "metadata");
  return normalizePartnerCode(firstString(
    payment.partner_code,
    payment.partnerCode,
    payment.ref,
    payment.referral_code,
    metadata.partner_code,
    metadata.partnerCode,
    metadata.ref,
    metadata.utm_ref,
    customFields.partner_code,
    customFields.ref,
    checkoutMetadata.partner_code,
    checkoutMetadata.ref,
    membershipMetadata.partner_code,
    membershipMetadata.ref
  ));
}

function expectedProductAmountUsd(product: Product, billing: string) {
  if (product.planType === "subscription" || product.planType === "service_subscription") {
    return billing === "yearly" && "yearlyPriceUsd" in product && typeof product.yearlyPriceUsd === "number" ? product.yearlyPriceUsd : billing === "yearly" ? product.priceUsd * 10 : product.priceUsd;
  }
  return product.priceUsd;
}

function inferWhopAmountUsd(amount: number | null, product: Product, billing: string) {
  if (amount === null) return 0;
  const expected = expectedProductAmountUsd(product, billing);
  const setupFee = "setupFeeUsd" in product && typeof product.setupFeeUsd === "number" ? product.setupFeeUsd : null;
  if (setupFee !== null && amount === setupFee * 100) return setupFee;
  if (amount === expected * 100) return expected;
  if (amount > 10000) return Number((amount / 100).toFixed(2));
  return Number(amount.toFixed(2));
}

async function recordPartnerCommissionFromPayment(input: { payment: WhopObject; product: Product; billing: string; paymentReference: string; customerEmail: string; status: string }) {
  const partnerCode = paymentPartnerCode(input.payment);
  if (!partnerCode) return { skipped: true, reason: "missing_partner_code" };
  if (!input.customerEmail) return { skipped: true, reason: "missing_customer_email" };
  const amountUsd = inferWhopAmountUsd(paymentAmount(input.payment), input.product, input.billing);
  if (amountUsd <= 0) return { skipped: true, reason: "non_positive_payment_amount" };

  const supabase = supabaseAdmin();
  const { data: existing, error: existingError } = await supabase
    .from("partner_commission_ledger")
    .select("id")
    .eq("payment_reference", input.paymentReference)
    .maybeSingle();
  if (existingError) throw existingError;
  if (existing?.id) return { skipped: true, reason: "commission_already_recorded", commissionId: existing.id };

  const isBusiness12000Campaign = input.product.id === business12000LaunchAffiliateCampaign.packageId && amountUsd === business12000LaunchAffiliateCampaign.saleAmountUsd;
  const purchaseCategory = isBusiness12000Campaign ? "subscription campaign" : input.product.planType;
  const packageName = isBusiness12000Campaign ? business12000LaunchAffiliateCampaign.packageName : input.product.name;
  const commission = calculatePartnerCommission(amountUsd, purchaseCategory, packageName, input.status || "paid");
  if (commission.commissionUsd <= 0) return { skipped: true, reason: commission.eligibility };

  const payoutWindow = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("partner_commission_ledger")
    .insert({
      partner_code: partnerCode,
      customer_email: input.customerEmail,
      purchase_category: purchaseCategory,
      package_name: packageName,
      purchase_amount: amountUsd,
      commission_percent: commission.percent,
      commission_amount: commission.commissionUsd,
      currency: paymentCurrency(input.payment).toUpperCase(),
      source: "whop_webhook",
      payment_reference: input.paymentReference,
      payout_status: "pending_review",
      payout_window: payoutWindow,
      admin_notes: `Auto-created from Whop webhook. Eligibility: ${commission.eligibility}${isBusiness12000Campaign ? "; special campaign=business-12000" : ""}`
    })
    .select("id,partner_code,commission_amount,payout_status")
    .single();
  if (error) throw error;

  await supabase.from("partner_referral_events").insert({
    partner_code: partnerCode,
    event_type: "purchase",
    email: input.customerEmail,
    ip_address: "whop_webhook",
    country: "Unknown",
    city: "Unknown",
    metadata: {
      source: "whop_webhook",
      productId: input.product.id,
      packageName,
      purchaseAmount: amountUsd,
      commissionPercent: commission.percent,
      commissionAmount: commission.commissionUsd,
      paymentReference: input.paymentReference,
      payoutWindow
    }
  });

  return { recorded: true, commission: data };
}

function conversionSourceUrl(payment: WhopObject) {
  return firstString(paymentTrackingValue(payment, "sourceUrl"), paymentTrackingValue(payment, "landingUrl"), process.env.NEXT_PUBLIC_APP_URL, "https://www.crelavo.com");
}

function creditsForProduct(product: Product, billing: string) {
  if (product.planType !== "subscription") return product.credits;
  if (billing === "yearly" && "yearlyCredits" in product && typeof product.yearlyCredits === "number") return product.yearlyCredits;
  return billing === "yearly" ? product.credits * 12 : product.credits;
}

function shouldAddCredits(product: Product, billing: string, payment: WhopObject) {
  return decideWhopCreditPayment(product,billing,payment);
}
async function profileByEmail(email: string, customerNameValue?: string | null) {
  const supabase = supabaseAdmin();
  const normalizedEmail = email.trim().toLowerCase();

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, email")
    .eq("email", normalizedEmail)
    .maybeSingle();

  if (profileError) throw profileError;
  if (profile) return profile;

  const { data: usersData, error: usersError } = await supabase.auth.admin.listUsers();
  if (usersError) throw usersError;
  const authUser = usersData.users.find((user) => user.email?.toLowerCase() === normalizedEmail);
  if (!authUser?.email) return null;

  const { data: createdProfile, error: createProfileError } = await supabase
    .from("profiles")
    .upsert({
      id: authUser.id,
      email: authUser.email.toLowerCase(),
      full_name: clean(authUser.user_metadata?.full_name) || clean(customerNameValue) || null,
      role: "user"
    }, { onConflict: "id" })
    .select("id, email")
    .single();

  if (createProfileError) throw createProfileError;
  return createdProfile;
}

async function addCredits(input: {
  email: string;
  customerName?: string | null;
  product: Product;
  billing: string;
  credits: number;
  idempotencyKey: string;
  paymentId: string;
  membershipId: string;
}) {
  if (!input.email) return { activated: false, reason: "missing_customer_email" };

  const profile = await profileByEmail(input.email, input.customerName);
  if (!profile) return { activated: false, reason: "crelavo_user_not_found" };

  const supabase = supabaseAdmin();
  if(process.env.STUDIO_WHOP_ATOMIC_PURCHASE_ENABLED==="true"&&!whopAtomicPurchaseEnabled())throw Error("whop_atomic_environment_unverified");
  if(whopAtomicPurchaseEnabled()){
    return commitVerifiedWhopPurchase(supabase,{profile,product:input.product,billing:input.billing,credits:input.credits,paymentId:input.paymentId,membershipId:input.membershipId,source:"webhook"});
  }
  const history=await findWhopLegacyPurchase(supabase,{paymentId:input.paymentId,userId:profile.id,credits:input.credits});
  if(history==="already_processed")return {activated:false as const,reason:"already_processed",profile};

  const { data: balanceRow, error: balanceReadError } = await supabase
    .from("credit_balances")
    .select("balance, reserved, current_subscription_credits, rolled_over_credits, topup_credits, bonus_credits, rollover_cap, subscription_status, billing_cycle_ends_at, active_subscription_package, active_subscription_billing")
    .eq("user_id", profile.id)
    .maybeSingle();

  if (balanceReadError) throw balanceReadError;

  const bucketUpdate = applyCreditPurchaseToBuckets({
    row: balanceRow,
    product: input.product,
    billing: input.billing === "yearly" ? "yearly" : input.billing === "one_time" ? "one_time" : "monthly",
    credits: input.credits
  });

  const { data: balance, error: balanceError } = await supabase
    .from("credit_balances")
    .upsert({
      user_id: profile.id,
      ...bucketUpdate
    }, { onConflict: "user_id" })
    .select("balance, reserved, current_subscription_credits, rolled_over_credits, topup_credits, bonus_credits, rollover_cap, billing_cycle_ends_at, updated_at")
    .single();

  if (balanceError) throw balanceError;

  const note = [
    input.idempotencyKey,
    `package=${input.product.id}`,
    `billing=${input.billing}`,
    input.paymentId ? `whop_payment=${input.paymentId}` : "",
    input.membershipId ? `membership=${input.membershipId}` : ""
  ].filter(Boolean).join(" | ");

  const { error: eventError } = await supabase
    .from("credit_events")
    .insert({
      user_id: profile.id,
      type: "purchase",
      amount: input.credits,
      note
    });

  if (eventError) throw eventError;
  return { activated: true, profile, balance, creditsAdded: input.credits };
}

async function handlePaymentSucceeded(event: string, payment: WhopObject, webhookId: string) {
  const planId = planIdFromPayment(payment);
  const mappedPlan = whopProductForPlanId(planId);
  const product = mappedPlan ? findPaymentProduct(mappedPlan.productId) : null;
  const email = customerEmail(payment);
  const name = customerName(payment);
  const amount = paymentAmount(payment);
  const paymentReference = paymentId(payment) || webhookId;
  const membershipReference = membershipId(payment);
  const billingReason = paymentBillingReason(payment);
  const status = paymentStatus(payment) || membershipStatus(payment);
  // Do not reset access, issue email/commission or write credits for an unverified amount.
  // Managed service events have their separate verification path.
  if(mappedPlan&&product&&product.credits>0){
    if(!whopPaymentAccountMatches(payment,process.env.WHOP_COMPANY_ID?.trim()))return {activation:{activated:false,reason:"payment_merchant_unverified"}};

    const preliminary=shouldAddCredits(product,mappedPlan.billing,payment);
    if(!preliminary.add&&!["free_trial_started_no_full_credits","preview_setup_payment_no_full_credits"].includes(preliminary.reason)){
      const activation={activated:false,reason:preliminary.reason};
      return {activation,creditReconciliation:buildWhopCreditReconciliation({event,webhookId,paymentReference,customerEmail:email,activation})};
    }
  }
  const profile = email ? await profileByEmail(email, name) : null;
  await recordWhopAnalytics({ eventId: webhookId, eventType: event, paymentId: paymentReference, membershipId: membershipReference, customerId: providerCustomerId(payment), planId, productId: mappedPlan?.productId, userId: profile?.id, amount: product ? inferWhopAmountUsd(amount, product, mappedPlan?.billing ?? "monthly") : amount, currency: paymentCurrency(payment), status: status || "paid", billingReason }).catch(() => undefined);
  if (profile) {
    await supabaseAdmin().from("profiles").update({ billing_status: "active", billing_failed_at: null, billing_restricted_at: null, billing_update_url: updatePaymentUrl(payment) || null, payment_provider_customer_id: providerCustomerId(payment) || undefined, normalized_email: email }).eq("id", profile.id);
    await supabaseAdmin().from("credit_balances").update({ subscription_status: "active", updated_at: new Date().toISOString() }).eq("user_id", profile.id);
  }

  const receiptEmailResult = await sendPaymentReceiptEmail({
    to: email,
    customerName: name,
    amountTotal: displayAmountInCents(amount),
    currency: paymentCurrency(payment),
    sessionId: paymentReference,
    paymentIntentId: paymentReference,
    receiptUrl: null
  });

  const adminPaymentNotificationResult = await sendAdminPaymentNotificationEmail({
    eventType: event,
    customerEmail: email,
    customerName: name,
    amountTotal: displayAmountInCents(amount),
    currency: paymentCurrency(payment),
    product: productTitle(payment) || "whop",
    productId: product?.id ?? mappedPlan?.productId ?? null,
    productName: product?.name ?? productTitle(payment) ?? null,
    billing: mappedPlan?.billing ?? null,
    billingReason,
    credits: product ? creditsForProduct(product, mappedPlan?.billing ?? "monthly") : null,
    sessionId: webhookId,
    subscriptionId: membershipReference,
    paymentIntentId: paymentReference,
    status
  });

  if (!mappedPlan || !product) {
    const activation = { activated: false, reason: "whop_plan_not_mapped", planId };
    const creditReconciliation = buildWhopCreditReconciliation({ event, webhookId, paymentReference, customerEmail: email, activation, receiptEmailResult, adminPaymentNotificationResult });
    return { receiptEmailResult, adminPaymentNotificationResult, activation, creditReconciliation };
  }

  const partnerCommissionResult = await recordPartnerCommissionFromPayment({
    payment,
    product,
    billing: mappedPlan.billing,
    paymentReference,
    customerEmail: email,
    status: status || "paid"
  }).catch((error) => ({ skipped: true, reason: error instanceof Error ? error.message : "partner_commission_record_failed" }));

  const activationDecision = shouldAddCredits(product, mappedPlan.billing, payment);
  const amountUsd = inferWhopAmountUsd(amount, product, mappedPlan.billing);
  const adConversionEventName = activationDecision.add ? "business_paid" : activationDecision.reason === "preview_setup_payment_no_full_credits" ? "preview_paid" : null;
  const adConversionResult = adConversionEventName ? await sendPaidAdConversions({
    eventName: adConversionEventName,
    eventId: `whop:${paymentReference}:${adConversionEventName}`,
    valueUsd: amountUsd,
    currency: paymentCurrency(payment).toUpperCase(),
    email,
    productId: product.id,
    packageName: product.name,
    partnerCode: paymentPartnerCode(payment),
    campaign: paymentCampaign(payment),
    fbclid: paymentTrackingValue(payment, "fbclid"),
    gclid: paymentTrackingValue(payment, "gclid"),
    gbraid: paymentTrackingValue(payment, "gbraid"),
    wbraid: paymentTrackingValue(payment, "wbraid"),
    sourceUrl: conversionSourceUrl(payment)
  }) : [{ provider: "meta" as const, status: "not_configured" as const, detail: `skipped_${activationDecision.reason}` }, { provider: "google_ads" as const, status: "not_configured" as const, detail: `skipped_${activationDecision.reason}` }];

  if (!activationDecision.add) {
    await recordPaymentFulfillment({
      paymentId: paymentReference,
      userId: profile?.id ?? null,
      planId,
      productTitle: product.name,
      amountUsd,
      credits: 0,
      kind: "skipped_preview",
      status: profile ? "skipped" : "pending_user",
      billingReason,
    }).catch(() => null);
    const activation = { activated: false, reason: activationDecision.reason, productId: product.id };
    const creditReconciliation = buildWhopCreditReconciliation({ event, webhookId, paymentReference, customerEmail: email, activation, receiptEmailResult, adminPaymentNotificationResult });
    return { receiptEmailResult, adminPaymentNotificationResult, partnerCommissionResult, adConversionResult, activation, creditReconciliation };
  }

  const credits = creditsForProduct(product, mappedPlan.billing);
  const previewLimit = previewLimitForPlan(product.id);
  if (profile && previewLimit > 0) {
    const entitlementStore = supabaseAdmin();
    const { data: existingEntitlement } = await entitlementStore.from("preview_entitlements").select("preview_used,trial_preview_used,business_trial_used").eq("user_id", profile.id).maybeSingle();
    await entitlementStore.from("preview_entitlements").upsert({ user_id: profile.id, plan_id: product.id, preview_limit: previewLimit, preview_used: Number(existingEntitlement?.preview_used ?? 0), trial_preview_limit: 1, trial_preview_used: Number(existingEntitlement?.trial_preview_used ?? 0), business_trial_used: Boolean(existingEntitlement?.business_trial_used), updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  }
  const activation = await addCredits({
    email,
    customerName: name,
    product,
    billing: mappedPlan.billing,
    credits,
    idempotencyKey: `whop:payment:${paymentReference}`,
    paymentId: paymentReference,
    membershipId: membershipReference
  });

  const activationProfileId = "profile" in activation && activation.profile ? activation.profile.id : profile?.id ?? null;
  const fulfillment=whopCreditFulfillment(activation.activated,"reason" in activation?activation.reason:undefined);
  await recordPaymentFulfillment({
    paymentId: paymentReference,
    userId: activationProfileId,
    planId,
    productTitle: product.name,
    amountUsd,
    credits: fulfillment.fulfilled ? credits : 0,
    kind: "credits",
    status: fulfillment.status,
    billingReason,
  });
  if (fulfillment.fulfilled && activationProfileId) {
    await recordCreditLedger({ userId: activationProfileId, delta: credits, reason: "purchase", paymentId: paymentReference, note: `${product.name} / ${mappedPlan.billing}` });
  }

  const creditActivationEmailResult = activation.activated
    ? await sendCreditActivationEmail({
        to: email,
        customerName: name,
        credits,
        note: `${product.name} activated after Whop payment confirmation.`,
        receiptReference: paymentReference,
        invoiceReference: membershipReference || null,
        newBalance: typeof activation.balance?.balance === "number" ? activation.balance.balance : null
      })
    : { skipped: true, reason: activation.reason };

  const creditReconciliation = buildWhopCreditReconciliation({
    event,
    webhookId,
    paymentReference,
    customerEmail: email,
    activation,
    receiptEmailResult,
    adminPaymentNotificationResult,
    creditActivationEmailResult
  });

  return { receiptEmailResult, adminPaymentNotificationResult, partnerCommissionResult, adConversionResult, activation, creditActivationEmailResult, creditReconciliation };
}

async function clearCreditsAfterMembershipEnd(payment: WhopObject) {
  const email = customerEmail(payment);
  if (!email) return { skipped: true, reason: "missing_customer_email" };
  const profile = await profileByEmail(email, customerName(payment));
  if (!profile) return { skipped: true, reason: "crelavo_user_not_found" };

  const supabase = supabaseAdmin();
  const { data: balanceRow, error: balanceReadError } = await supabase
    .from("credit_balances")
    .select("balance, reserved, current_subscription_credits, rolled_over_credits, topup_credits, bonus_credits, billing_cycle_ends_at, updated_at")
    .eq("user_id", profile.id)
    .maybeSingle();
  if (balanceReadError) throw balanceReadError;

  if(!balanceRow||!whopSubscriptionExpiryAllowed(balanceRow))return {skipped:true,reason:"wallet_reservation_or_balance_review_required"};
  const termEnd=Date.parse(String(balanceRow.billing_cycle_ends_at??""));
  if(!Number.isFinite(termEnd)||termEnd>Date.now())return {skipped:true,reason:"subscription_term_not_ended"};

  const endedMembership=membershipId(payment);
  if(!endedMembership)return {skipped:true,reason:"membership_identity_review_required"};
  const purchase=await supabase.from("credit_events").select("note").eq("user_id",profile.id).eq("type","purchase").ilike("note","%billing=%").order("created_at",{ascending:false}).limit(30);
  if(purchase.error)return {skipped:true,reason:"membership_identity_review_required"};
  const lastSubscription=purchase.data?.find(row=>String(row.note??"").split(" | ").some(part=>part==="billing=monthly"||part==="billing=yearly"));
  if(!lastSubscription||!String(lastSubscription.note??"").split(" | ").includes("membership="+endedMembership))return {skipped:true,reason:"membership_identity_review_required"};
  // Candidate RPC is installed and tested in isolation only. Explicit release
  // configuration and migration are required before enabling it in production.
  if(process.env.VERCEL_ENV==="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://yahegfagwxvixjnybkaw.supabase.co"&&process.env.STUDIO_WHOP_ATOMIC_EXPIRY_ENABLED==="true"){
    const result=await supabase.rpc("studio_whop_expire_subscription",{p_user:profile.id,p_membership:endedMembership,p_expected_updated_at:balanceRow.updated_at});
    if(result.error)throw Error("subscription_expiry_unconfirmed");
    if(result.data==="expired"||result.data==="already_expired")return {cleared:true,atomic:true,alreadyExpired:result.data==="already_expired"};
    return {skipped:true,reason:"subscription_expiry_review_required"};
  }
  const update = clearSubscriptionCreditBuckets({ row: balanceRow });
  const expiredAmount = Number(balanceRow?.current_subscription_credits ?? 0) + Number(balanceRow?.rolled_over_credits ?? 0);
  const { data: balance, error: balanceError } = await supabase
    .from("credit_balances")
    .update(update).eq("user_id",profile.id).eq("updated_at",balanceRow.updated_at).eq("reserved",0)
    .select("balance, reserved, current_subscription_credits, rolled_over_credits, topup_credits, bonus_credits, subscription_status, updated_at")
    .maybeSingle();
  if (balanceError) throw balanceError;

  if(!balance)return {skipped:true,reason:"wallet_changed_review_required"};
  if (expiredAmount > 0) {
    await supabase.from("credit_events").insert({
      user_id: profile.id,
      type: "adjustment",
      amount: -expiredAmount,
      note: `Subscription credits expired after Whop membership end | membership=${membershipId(payment) || "unknown"}`
    });
  }

  return { cleared: true, profile, balance, expiredAmount };
}

async function handleAttentionEvent(event: string, payment: WhopObject, webhookId: string) {
  const planId = planIdFromPayment(payment);
  const email = customerEmail(payment);
  const profile = email ? await profileByEmail(email, customerName(payment)) : null;
  let billingFailureEmailResult: unknown = null;
  if (event === "payment.failed" && profile) {
    const failedAt = new Date().toISOString();
    await supabaseAdmin().from("profiles").update({ billing_status: "payment_failed", billing_failed_at: failedAt, billing_update_url: updatePaymentUrl(payment) || null, payment_provider_customer_id: providerCustomerId(payment) || undefined }).eq("id", profile.id);
    await supabaseAdmin().from("credit_balances").update({ subscription_status: "payment_failed", updated_at: failedAt }).eq("user_id", profile.id);
    billingFailureEmailResult = await sendBillingFailureEmail({ to: email, customerName: customerName(payment), amountTotal: displayAmountInCents(paymentAmount(payment)), currency: paymentCurrency(payment), updatePaymentUrl: updatePaymentUrl(payment), reason: paymentStatus(payment) || paymentSubstatus(payment) });
  }

  const mappedPlan = whopProductForPlanId(planId);
  const product = mappedPlan ? findPaymentProduct(mappedPlan.productId) : null;
  await recordWhopAnalytics({ eventId: webhookId, eventType: event, paymentId: paymentId(payment), membershipId: membershipId(payment), customerId: providerCustomerId(payment), planId, productId: mappedPlan?.productId, userId: profile?.id, amount: product ? inferWhopAmountUsd(paymentAmount(payment), product, mappedPlan?.billing ?? "monthly") : paymentAmount(payment), currency: paymentCurrency(payment), status: event === "membership.deactivated" ? "deactivated" : paymentStatus(payment) || membershipStatus(payment) || event, billingReason: paymentBillingReason(payment) }).catch(() => undefined);
  const creditClearResult = event === "membership.deactivated" ? await clearCreditsAfterMembershipEnd(payment).catch((error) => ({ skipped: true, reason: error instanceof Error ? error.message : "credit_clear_failed" })) : null;

  const emailResult = await sendAdminPaymentNotificationEmail({
    eventType: event,
    customerEmail: customerEmail(payment),
    customerName: customerName(payment),
    amountTotal: displayAmountInCents(paymentAmount(payment)),
    currency: paymentCurrency(payment),
    product: productTitle(payment) || "whop",
    productId: product?.id ?? mappedPlan?.productId ?? null,
    productName: product?.name ?? productTitle(payment) ?? null,
    billing: mappedPlan?.billing ?? null,
    billingReason: paymentBillingReason(payment),
    credits: product?.credits ?? null,
    sessionId: webhookId,
    subscriptionId: membershipId(payment),
    paymentIntentId: paymentId(payment) || null,
    status: paymentStatus(payment) || membershipStatus(payment)
  });

  return { emailResult, creditClearResult, billingFailureEmailResult };
}

export async function POST(request: Request) {
  const body = await request.text();

  if (!verifyWhopWebhook(body, request)) {
    return Response.json({ error: "Missing or invalid Whop webhook signature." }, { status: 400 });
  }

  try {
    const payload = JSON.parse(body) as WhopObject;
    const event = eventType(payload);
    const payment = paymentFromPayload(payload);
    const webhookId = request.headers.get("webhook-id") ?? paymentId(payment) ?? event;

    // Signed events are retained for reconciliation; no automatic entitlement is granted.
    const businessData=eventData(payload);
    const business=classifyBusinessEvent(businessData);
    const originalBusinessPayment=whopOriginalPaymentId(businessData);
    const businessMembership=firstString(membershipId(payment),event.startsWith("membership.")?businessData.id:"");
    const extraOrder=addonOrderFromEvent(businessData),extraProduct=addonProduct();
    const extraRelated=!!extraProduct&&business.productIds.includes(extraProduct);
    let businessRelated=business.isBusiness||extraRelated;
    if(!businessRelated&&process.env.CRELAVO_BUSINESS_MANAGED_SERVICE_LIVE==="1"&&(originalBusinessPayment||businessMembership)&&["refund.created","dispute.created","payment.failed","membership.deactivated","membership.activated"].includes(event)){
      const db=supabaseAdmin();
      const matches=originalBusinessPayment?await db.from("payment_provider_events").select("event_id").eq("provider","whop").eq("payload->>creativeService","true").eq("payload->>paymentId",originalBusinessPayment).limit(1):null;
      if(matches?.error)throw Error("Business payment reconciliation unavailable");
      businessRelated=Boolean(matches?.data?.length);
      if(!businessRelated&&businessMembership){
        const related=await db.from("payment_provider_events").select("event_id").eq("provider","whop").eq("payload->>creativeService","true").eq("payload->>membershipId",businessMembership).limit(1);
        if(related.error)throw Error("Business membership reconciliation unavailable");
        businessRelated=Boolean(related.data?.length);
      }
    }
    if(businessRelated){
      const entry=await supabaseAdmin().from("payment_provider_events").upsert({
        provider:"whop",event_id:webhookId,event_type:event,user_id:null,
        payload:{creativeService:true,event,paymentId:originalBusinessPayment||"",membershipId:businessMembership,planIds:business.planIds,productIds:business.productIds,addonOrderId:extraOrder,reviewStatus:"pending_review",entitlementsGranted:false}
      },{onConflict:"provider,event_id",ignoreDuplicates:true});
      if(entry.error)return Response.json({error:"Creative payment review could not be recorded."},{status:503});
      if(event==="refund.created"||event==="dispute.created")await recordWhopReversalNotice(webhookId,event,originalBusinessPayment);
      if(["refund.created","dispute.created","payment.failed","membership.deactivated"].includes(event))await holdManagedAdverseEvent(webhookId,event,originalBusinessPayment||"",businessMembership);
      if(["refund.created","dispute.created","payment.failed"].includes(event)&&originalBusinessPayment&&process.env.VERCEL_ENV!=="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://bwzxdxqgrgbsvndinmrv.supabase.co"){const hold=await supabaseAdmin().rpc("business_hold_extra_payment",{p_payment:originalBusinessPayment});if(hold.error)return Response.json({error:"Extra payment review unconfirmed."},{status:503});}
      if(event==="payment.succeeded"){
        try{
          if(extraRelated){const extra=await reconcileExtraPayment(extraOrder,originalBusinessPayment||"");return Response.json({received:true,creativeService:true,extraOrder:true,reviewStatus:extra.reason,entitlementsGranted:false,extraPaid:extra.activated});}
          const activation=await reconcileManagedPayment(originalBusinessPayment||"",businessMembership);
          if(activation.activated){await flushManagedNotice("term:"+activation.termId+":active");return Response.json({received:true,creativeService:true,reviewStatus:"verified",entitlementsGranted:true});}
          return Response.json({received:true,creativeService:true,reviewStatus:"pending_review",reason:activation.reason,entitlementsGranted:false});
        }catch{return Response.json({error:"Creative payment activation requires reconciliation."},{status:503});}
      }
      return Response.json({received:true,creativeService:true,reviewStatus:"pending_review",entitlementsGranted:false});
    }

    if (event === "payment.succeeded") {
      const originalPaymentId=whopOriginalPaymentId(payment);
      if(!originalPaymentId)return Response.json({received:true,ignored:true,reason:"payment_id_unverified"});
      if(whopPaymentHasReversal(payment)||await whopReversalNoticeExists(originalPaymentId))return Response.json({received:true,ignored:true,reason:"payment_reversed_or_disputed"});
      // A signed event is a notification, not a substitute for the current provider receipt.
      const receipt=await retrieveVerifiedWhopReceipt(originalPaymentId);
      const eventVariant=whopPaymentVariantId(payment),eventEmail=verifiedReceiptEmail(payment),receiptEmail=verifiedReceiptEmail(receipt);
      if((eventVariant&&eventVariant!==whopPaymentVariantId(receipt))||(eventEmail&&eventEmail!==receiptEmail)||!receiptEmail||whopPaymentHasReversal(receipt)||await whopReversalNoticeExists(originalPaymentId))return Response.json({received:true,ignored:true,reason:"payment_receipt_review_required"});
      const result=await handlePaymentSucceeded(event,receipt,webhookId);
      const activated=!!result.activation?.activated;
      console.info("Whop payment receipt processed",{activated});
      return Response.json({received:true,activated});
    }

    if (["payment.failed", "membership.deactivated", "refund.created", "dispute.created"].includes(event)) {
      if(event==="refund.created"||event==="dispute.created")await recordWhopReversalNotice(webhookId,event,whopOriginalPaymentId(eventData(payload)));
      if(event==="refund.created")await applyVerifiedWhopRefund(whopOriginalPaymentId(eventData(payload)));
      const adminPaymentNotificationResult = await handleAttentionEvent(event, payment, webhookId);
      console.warn("Whop attention event", { event, adminPaymentNotificationResult });
      return Response.json({ received: true, adminPaymentNotificationResult });
    }

    if (event === "membership.activated") {
      const adminPaymentNotificationResult = await handleAttentionEvent(event, payment, webhookId);
      console.log("Whop membership activated", { event, adminPaymentNotificationResult });
      return Response.json({ received: true, adminPaymentNotificationResult });
    }

    return Response.json({ received: true, ignored: true, event });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Whop webhook error.";
    return Response.json({ error: message }, { status: 400 });
  }
}
