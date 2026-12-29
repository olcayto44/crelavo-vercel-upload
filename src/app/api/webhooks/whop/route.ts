import {holdSpaceEvent,reconcileSpacePaid,spaceBillingKnownReference,spaceBillingProviderReference} from "@/lib/space-managed-billing";
import {whopManagedReferences} from "@/lib/whop-payment-state";
import {recordWhopReversalNotice} from "@/lib/whop-reversal-notice";
import {spaceWebhookCatalog,resolveSpaceWebhookScope} from "@/lib/space-whop-payment-proof";
import {businessWebhookCatalog,resolveBusinessWebhookScope} from "@/lib/business-whop-plans";
import {liveBusiness,reconcileManagedPayment,holdManagedAdverseEvent,businessBillingKnownReference,businessBillingProviderReference} from "@/lib/business-managed-billing";
import {recordNewWhopNetObservation} from "@/lib/whop-net-credit-observation";
import {creditPaymentDecision} from "@/lib/whop-credit-payment-decision";
import {whopAtomicPurchaseEnabled,commitVerifiedWhopPurchase} from "@/lib/studio-agent/whop-atomic-purchase";
import { whopReportedMoney, verifiedWhopPurchase } from "@/lib/whop-verified-revenue";
import {verifiedPartnerPayment,matchesPartnerCheckout,matchesFulfilledPartnerPayment} from "@/lib/partner-paid-attribution";
import crypto from "node:crypto";
import { sendPaidAdConversions } from "@/lib/ad-conversions";
import { applyCreditPurchaseToBuckets, creditsForBilling } from "@/lib/credit-rollover";
import { findPaymentProduct } from "@/lib/data";
import { sendAdminPaymentNotificationEmail, sendBillingFailureEmail, sendCreditActivationEmail, sendPaymentReceiptEmail } from "@/lib/payment-email";
import { business12000LaunchAffiliateCampaign, calculatePartnerCommission, normalizePartnerCode } from "@/lib/partner-program";
import { supabaseAdmin } from "@/lib/supabase";
import { whopProductForPlanId } from "@/lib/whop";
import { buildWhopCreditReconciliation } from "@/lib/whop-reconciliation";
import { previewLimitForPlan } from "@/lib/billing-entitlements";
import { recordWhopAnalytics } from "@/lib/whop-analytics";
import { recordCreditLedger, recordPaymentFulfillment, readPaymentFulfillment } from "@/lib/admin-operations";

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

function displayAmountInCents(amount: number | null) {
  if (amount === null) return null;
  return Math.round(amount * 100);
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
  return whopReportedMoney(payment).amount;
}

function paymentCurrency(payment: WhopObject) {
  return whopReportedMoney(payment).currency??firstString(payment.currency, "usd").toLowerCase();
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
  return firstString(paymentPlan(payment).id, payment.plan_id, nestedString(payment, ["plan", "uid"]));
}

function customerEmail(payment: WhopObject) {
  const user = paymentUser(payment);
  return firstString(user.email, payment.email, payment.customer_email).toLowerCase();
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
  // Membership lifecycle webhooks contain a top-level mem_ ID, not a pay_ ID.
  // Conflicting valid references must never select a wallet for credit expiration.
  const candidates = [membership.id, payment.membership_id, nestedString(payment, ["member", "id"]), payment.id]
    .map(clean).filter(value => /^mem_[A-Za-z0-9_-]{3,156}$/.test(value));
  const unique = [...new Set(candidates)];
  return unique.length === 1 ? unique[0] : "";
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



async function recordPartnerCommissionFromPayment(input: { payment: WhopObject; product: Product; billing: string; planId:string; paymentReference: string; customerEmail: string; ownerId:string|null; eligible:boolean }) {
  const partnerCode = paymentPartnerCode(input.payment);
  if (!partnerCode || !input.customerEmail || !input.ownerId) return { skipped: true, reason: "partner_or_owner_missing" };
  const paid=verifiedPartnerPayment(input.payment,input.paymentReference,input.billing,input.product.planType,input.eligible);
  if(!paid)return {skipped:true,reason:"verified_initial_paid_purchase_required"};
  const db=supabaseAdmin(),email=input.customerEmail.trim().toLowerCase();
  const fulfilled=await db.from("payment_fulfillments").select("whop_payment_id,user_id,plan_id,amount_usd,credits,kind,status").eq("whop_payment_id",input.paymentReference).maybeSingle();
  if(fulfilled.error)throw Error("partner_fulfillment_unavailable");
  if(!matchesFulfilledPartnerPayment(fulfilled.data,{reference:input.paymentReference,owner:input.ownerId,plan:input.planId,credits:creditsForProduct(input.product,input.billing),amount:paid.value}))return {skipped:true,reason:"fulfilled_credit_purchase_required"};
  const account=await db.auth.admin.getUserById(input.ownerId);
  if(account.error||!account.data.user?.email_confirmed_at||account.data.user.email?.trim().toLowerCase()!==email)return {skipped:true,reason:"confirmed_payment_owner_required"};
  const profile=await db.from("partner_profiles").select("id,application_id,email,status,approved_at").eq("partner_code",partnerCode).maybeSingle();
  if(profile.error)throw Error("partner_profile_unavailable");
  const partner=profile.data;
  if(!partner||partner.status!=="live"||partner.email?.trim().toLowerCase()===email||!partner.approved_at||Date.parse(partner.approved_at)>Date.parse(paid.paidAt))return {skipped:true,reason:"active_distinct_partner_required"};
  const app=await db.from("partner_applications").select("status").eq("id",partner.application_id).eq("email",partner.email).maybeSingle();
  if(app.error)throw Error("partner_application_unavailable");
  if(app.data?.status!=="live")return {skipped:true,reason:"live_partner_application_required"};
  const {data:intents,error:intentError}=await db.from("checkout_intents").select("checkout_url,started_at").eq("provider","whop").eq("user_id",input.ownerId).eq("product_id",input.product.id).eq("billing_interval",input.billing).gte("started_at",new Date(Date.parse(paid.paidAt)-30*86400000).toISOString()).lte("started_at",paid.paidAt).order("started_at",{ascending:false}).limit(51);
  if(intentError)throw Error("checkout_evidence_unavailable");
  // Reject uncertain or competing referral claims rather than pick one.
  if(!intents?.length||intents.length>50||!intents.every(row=>matchesPartnerCheckout(row,input.planId,partnerCode,paid.paidAt)))return {skipped:true,reason:"unambiguous_checkout_attribution_required"};
  const isCampaign=input.product.id===business12000LaunchAffiliateCampaign.packageId&&paid.value===business12000LaunchAffiliateCampaign.saleAmountUsd;
  const purchaseCategory=isCampaign?"subscription campaign":input.product.planType;
  const packageName=isCampaign?business12000LaunchAffiliateCampaign.packageName:input.product.name;
  const commission=calculatePartnerCommission(paid.value,purchaseCategory,packageName,"paid");
  if(commission.commissionUsd<=0||commission.commissionUsd>=paid.netUsd)return {skipped:true,reason:"commission_requires_margin_review"};
  // DB unique payment reference prevents a concurrent replay from double-recording a commission.
  const {data,error}=await db.from("partner_commission_ledger").insert({
   partner_code:partnerCode,customer_email:email,customer_user_id:input.ownerId,purchase_category:purchaseCategory,package_name:packageName,purchase_amount:paid.value,commission_percent:commission.percent,commission_amount:commission.commissionUsd,currency:"USD",source:"whop_webhook",payment_reference:paid.transactionId,payout_status:"pending_review",payout_window:paid.holdUntil,admin_notes:"Verified initial paid USD purchase and matching checkout intent. Pending 30-day hold, current refund/chargeback review and finance margin approval; no payout authorized."
  }).select("id,partner_code,commission_amount,payout_status").single();
  if(error?.code==="23505")return {skipped:true,reason:"commission_already_recorded"};
  if(error)throw Error("partner_commission_record_failed");
  return {recorded:true,commission:data};
}

function conversionSourceUrl(payment: WhopObject) {
  return firstString(paymentTrackingValue(payment, "sourceUrl"), paymentTrackingValue(payment, "landingUrl"), process.env.NEXT_PUBLIC_APP_URL, "https://www.crelavo.com");
}

function creditsForProduct(product: Product, billing: string) {
  if (billing !== "monthly" && billing !== "yearly" && billing !== "one_time") throw Error("invalid_billing_mode");
  return creditsForBilling(product, billing);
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
  if(whopAtomicPurchaseEnabled()){
    return commitVerifiedWhopPurchase(supabase,{profile,product:input.product,billing:input.billing,credits:input.credits,paymentId:input.paymentId,membershipId:input.membershipId,source:"webhook"});
  }
  const { data: existingEvent, error: existingError } = await supabase
    .from("credit_events")
    .select("id")
    .eq("user_id", profile.id)
    .ilike("note", `%${input.idempotencyKey}%`)
    .maybeSingle();

  if (existingError) throw existingError;
  if (existingEvent) return { activated: false, reason: "already_processed", profile };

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
  const paymentReference = paymentId(payment);
  if(!/^pay_[A-Za-z0-9_-]{1,156}$/.test(paymentReference))throw Error("verified_payment_reference_required");
  const membershipReference = membershipId(payment);
  const billingReason = paymentBillingReason(payment);
  const status = paymentStatus(payment) || membershipStatus(payment);
  // Check verified full-payment terms before touching the customer, analytics, emails or wallet.
  const activationDecision=mappedPlan&&product?creditPaymentDecision(product,mappedPlan.billing,payment,paymentReference):null;
  if(activationDecision?.review)throw Error(activationDecision.reason);
  const profile = email ? await profileByEmail(email, name) : null;
  const priorFulfillment=await readPaymentFulfillment(paymentReference);
  if(priorFulfillment){
    if(priorFulfillment.plan_id!==planId||(priorFulfillment.user_id&&priorFulfillment.user_id!==profile?.id))throw Error("fulfillment_scope_conflict");
    if(priorFulfillment.status==="fulfilled"||priorFulfillment.status==="reversed"||priorFulfillment.status==="skipped")return {activation:{activated:false,reason:"terminal_payment_record"}};
  }
  await recordWhopAnalytics({ eventId: webhookId, eventType: event, paymentId: paymentReference, membershipId: membershipReference, customerId: providerCustomerId(payment), planId, productId: mappedPlan?.productId, userId: profile?.id, ...whopReportedMoney(payment), status: status || "paid", billingReason }).catch(() => undefined);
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

  if(!activationDecision)throw Error("payment_terms_review_required");
  const verifiedPayment=verifiedWhopPurchase(payment,paymentReference);
  const amountUsd = verifiedPayment?.value??0;
  const adConversionEventName = verifiedPayment ? (activationDecision.add ? "business_paid" : activationDecision.reason === "preview_setup_payment_no_full_credits" ? "preview_paid" : null) : null;
  const adConversionResult = adConversionEventName ? await sendPaidAdConversions({
    eventName: adConversionEventName,
    eventId: `whop:${paymentReference}:${adConversionEventName}`,
    valueUsd: amountUsd,
    currency: "USD",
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
    return { receiptEmailResult, adminPaymentNotificationResult, partnerCommissionResult:{skipped:true,reason:"fulfilled_credit_purchase_required"}, adConversionResult, activation, creditReconciliation };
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
  const fulfillmentComplete = activation.activated || (activation.reason === "already_processed" && Boolean(activationProfileId));
  await recordPaymentFulfillment({
    paymentId: paymentReference,
    userId: activationProfileId,
    planId,
    productTitle: product.name,
    amountUsd,
    credits: fulfillmentComplete ? credits : 0,
    kind: "credits",
    status: fulfillmentComplete ? "fulfilled" : "pending_user",
    billingReason,
  }).catch(() => null);
  const partnerCommissionResult = fulfillmentComplete && activationProfileId ? await recordPartnerCommissionFromPayment({payment,product,billing:mappedPlan.billing,planId,paymentReference,customerEmail:email,ownerId:activationProfileId,eligible:activationDecision.add}).catch(()=>({skipped:true,reason:"partner_commission_record_failed"})) : {skipped:true,reason:"fulfilled_credit_purchase_required"};
  if(activation.activated&&activationProfileId&&!priorFulfillment)await recordNewWhopNetObservation(supabaseAdmin(),payment,{reference:paymentReference,owner:activationProfileId,email,plan:planId,credits}).catch(()=>false);
  if (activation.activated && activationProfileId) {
    await recordCreditLedger({ userId: activationProfileId, delta: credits, reason: "purchase", paymentId: paymentReference, note: `${product.name} / ${mappedPlan.billing}` }).catch(() => null);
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

  const mapped=whopProductForPlanId(planIdFromPayment(payment));
  const product=mapped?findPaymentProduct(mapped.productId):null;
  const membership=membershipId(payment);
  if(!mapped||!membership||product?.planType!=="subscription"||!["monthly","yearly"].includes(mapped.billing))return {skipped:true,reason:"membership_review"};
  const result=await supabaseAdmin().rpc("studio_whop_expire_subscription_credits",{p_user:profile.id,p_membership:membership,p_product:product.id,p_billing:mapped.billing});
  if(result.error)throw Error("membership_expiration_unconfirmed");
  if(result.data?.state==="cleared"||result.data?.state==="already_cleared")return {cleared:true,profile,balance:result.data.balance,expiredAmount:result.data.expiredAmount};
  return {skipped:true,reason:result.data?.state||"membership_review"};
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
  await recordWhopAnalytics({ eventId: webhookId, eventType: event, paymentId: /^pay_[A-Za-z0-9_-]{1,156}$/.test(paymentId(payment)) ? paymentId(payment) : undefined, membershipId: membershipId(payment), customerId: providerCustomerId(payment), planId, productId: mappedPlan?.productId, userId: profile?.id, ...whopReportedMoney(payment), status: event === "membership.deactivated" ? "deactivated" : paymentStatus(payment) || membershipStatus(payment) || event, billingReason: paymentBillingReason(payment) }).catch(() => undefined);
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

    // Managed service subscriptions must never fall into the Studio credit wallet.
    const data=eventData(payload),spaceCatalog=spaceWebhookCatalog(payment,data),spacePlan=spaceCatalog.plan,businessCatalog=businessWebhookCatalog(payment,data);
    const refs=whopManagedReferences(payment,data),spacePayment=refs.paymentId,spaceMember=refs.membershipId;
    const spaceAdverse=["refund.created","dispute.created","payment.failed","membership.deactivated"].includes(event);
    if(event==="refund.created"||event==="dispute.created"){
      try{await recordWhopReversalNotice(webhookId,event,spacePayment)}catch{return Response.json({received:false},{status:503})}
    }
    if(refs.conflict||(spaceCatalog.isSpace&&businessCatalog.isBusiness)||((spaceAdverse||event==="payment.succeeded")&&!spacePayment&&!spaceMember))return Response.json({received:false},{status:503});
    let isSpace:boolean;
    try{isSpace=await resolveSpaceWebhookScope(event,spaceCatalog,spacePayment,spaceMember,spaceBillingKnownReference,spaceBillingProviderReference)}
    catch{return Response.json({received:false},{status:503})}
    if(isSpace&&businessCatalog.isBusiness)return Response.json({received:false},{status:503});
    if(isSpace){
      if(!spacePayment&&!spaceMember)return Response.json({received:false},{status:400});
      const saved=await supabaseAdmin().from("payment_provider_events").upsert({
        provider:"whop",event_id:"space:"+webhookId,event_type:event,user_id:null,
        payload:{spaceDesign:true,paymentId:spacePayment,membershipId:spaceMember,planId:spacePlan?.planId??null,fulfillment:"pending_review"}
      },{onConflict:"provider,event_id",ignoreDuplicates:true});
      if(saved.error)return Response.json({received:false},{status:503});
      try{
        if(spaceAdverse){const held=await holdSpaceEvent(webhookId,event,spacePayment,spaceMember);return Response.json({received:held},{status:held?200:503})}
        if(event==="payment.succeeded"){
          if(!spacePayment||!spaceMember)return Response.json({received:false},{status:503});
          const outcome=await reconcileSpacePaid(spacePayment,spaceMember);
          if(!outcome.activated)console.warn("space_payment_pending",outcome.reason);
          return Response.json({received:outcome.activated},{status:outcome.activated?200:503});
        }
        return Response.json({received:true,ignored:true});
      }catch{return Response.json({received:false},{status:503})}
    }
    let isBusiness:boolean;
    try{isBusiness=await resolveBusinessWebhookScope(event,businessCatalog,spacePayment,spaceMember,businessBillingKnownReference,businessBillingProviderReference)}
    catch{return Response.json({received:false},{status:503})}
    if(isBusiness){
      if(!liveBusiness())return Response.json({received:false},{status:503});
      if(!spacePayment&&!spaceMember)return Response.json({received:false},{status:400});
      if(event!=="payment.succeeded"&&!spaceAdverse)return Response.json({received:true,ignored:true});
      try{
        const db=supabaseAdmin();
        const saved=await db.from("payment_provider_events").upsert({provider:"whop",event_id:"business:"+webhookId,event_type:event,user_id:null,payload:{creativeService:true,paymentId:spacePayment,membershipId:spaceMember,planId:businessCatalog.plan}},{onConflict:"provider,event_id",ignoreDuplicates:true});
        if(saved.error)return Response.json({received:false},{status:503});
        if(spaceAdverse){await holdManagedAdverseEvent(webhookId,event,spacePayment||"",spaceMember||"");return Response.json({received:true})}
        if(!spacePayment||!spaceMember)return Response.json({received:false},{status:503});
        const outcome=await reconcileManagedPayment(spacePayment,spaceMember);
        if(!outcome.activated)console.error("Business activation pending",outcome.reason);
        return Response.json({received:outcome.activated},{status:outcome.activated?200:503});
      }catch{return Response.json({received:false},{status:503})}
    }
    if (event === "payment.succeeded") {
      const result = await handlePaymentSucceeded(event, payment, webhookId);
      console.log("Whop payment succeeded", result);
      return Response.json({ received: true, result });
    }

    if (["payment.failed", "membership.deactivated", "refund.created", "dispute.created"].includes(event)) {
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
