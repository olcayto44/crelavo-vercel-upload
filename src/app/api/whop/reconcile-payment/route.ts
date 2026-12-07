import {whopAtomicPurchaseEnabled,commitVerifiedWhopPurchase} from "@/lib/studio-agent/whop-atomic-purchase";
import { whopReportedMoney, verifiedWhopPurchase } from "@/lib/whop-verified-revenue";
import { applyCreditPurchaseToBuckets, creditsForBilling } from "@/lib/credit-rollover";
import { recordCreditLedger, recordPaymentFulfillment, readPaymentFulfillment } from "@/lib/admin-operations";
import { findPaymentProduct } from "@/lib/data";
import { sendAdminPaymentNotificationEmail, sendCreditActivationEmail } from "@/lib/payment-email";
import { bearerTokenFromRequest, supabaseAdmin } from "@/lib/supabase";
import {rateLimit,rateLimitResponse} from "@/lib/security";
import { whopProductForPlanId } from "@/lib/whop";
import { recordWhopAnalytics } from "@/lib/whop-analytics";

type WhopObject = Record<string, unknown>;
type Product = NonNullable<ReturnType<typeof findPaymentProduct>>;

function clean(value: unknown) {
  return String(value ?? "").trim();
}

function nestedObject(source: WhopObject, key: string) {
  const value = source[key];
  return value && typeof value === "object" && !Array.isArray(value) ? value as WhopObject : {};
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

function paymentPlan(payment: WhopObject) {
  return nestedObject(payment, "plan");
}

function paymentUser(payment: WhopObject) {
  return nestedObject(payment, "user");
}

function paymentMembership(payment: WhopObject) {
  return nestedObject(payment, "membership");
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
  return firstString(paymentPlan(payment).id, payment.plan_id);
}

function customerEmail(payment: WhopObject) {
  return firstString(paymentUser(payment).email, payment.email, payment.customer_email).toLowerCase();
}

function customerName(payment: WhopObject) {
  return firstString(paymentUser(payment).name, payment.name, payment.customer_name);
}

function membershipId(payment: WhopObject) {
  return firstString(paymentMembership(payment).id, payment.membership_id, nestedObject(payment, "member").id);
}

function membershipStatus(payment: WhopObject) {
  return firstString(paymentMembership(payment).status, payment.membership_status);
}

function creditsForProduct(product: Product, billing: string) {
  if (billing !== "monthly" && billing !== "yearly" && billing !== "one_time") throw Error("invalid_billing_mode");
  return creditsForBilling(product, billing);
}

function paymentSucceeded(payment: WhopObject) {
  return paymentStatus(payment) === "paid" || paymentSubstatus(payment) === "succeeded" || Boolean(payment.paid_at);
}

function shouldAddCredits(product: Product, billing: string, payment: WhopObject) {
  if (!product.credits || product.credits <= 0) return { add: false, reason: "no_credits_to_add" };

  const amount = paymentAmount(payment);
  const reason = paymentBillingReason(payment);
  const status = membershipStatus(payment);

  if (product.planType === "topup") return { add: true, reason: "one_time_credit_purchase" };
  if (product.planType !== "subscription") return { add: false, reason: "service_subscription_no_credit_balance" };

  const setupFeeUsd = "setupFeeUsd" in product && typeof product.setupFeeUsd === "number" ? product.setupFeeUsd : undefined;
  const expectedRenewalUsd = billing === "yearly" && "yearlyPriceUsd" in product && typeof product.yearlyPriceUsd === "number" ? product.yearlyPriceUsd : billing === "yearly" ? product.priceUsd * 10 : product.priceUsd;
  const renewalSizedPayment = amountMatchesUsd(amount, expectedRenewalUsd);
  const setupFeePayment = typeof setupFeeUsd === "number" && setupFeeUsd > 0 && amountMatchesUsd(amount, setupFeeUsd);
  const previewPayment = status === "trialing" || setupFeePayment || (reason === "subscription_create" && !renewalSizedPayment);
  if (previewPayment) return { add: false, reason: setupFeeUsd === 0 ? "free_trial_started_no_full_credits" : "preview_setup_payment_no_full_credits" };

  const renewalPayment = ["subscription_cycle", "subscription", "subscription_create"].includes(reason) || renewalSizedPayment;
  if (renewalPayment) return { add: true, reason: "subscription_renewal_credits" };

  return { add: false, reason: "subscription_payment_not_eligible_for_full_credits" };
}

function whopApiKey() {
  const raw = clean(process.env.WHOP_API_KEY).replace(/^['\"]|['\"]$/g, "");
  return raw
    .replace(/^WHOP_API_KEY\s*=\s*/i, "")
    .replace(/^Authorization\s*:\s*/i, "")
    .replace(/^Bearer\s+/i, "")
    .trim();
}

async function retrieveWhopPayment(paymentIdValue: string) {
  const apiKey = whopApiKey();
  if (!apiKey) throw new Error("Missing WHOP_API_KEY");

  const response = await fetch(`https://api.whop.com/api/v1/payments/${encodeURIComponent(paymentIdValue)}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json"
    },
    cache: "no-store"
  });

  const text = await response.text();
  let payload: unknown = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = { raw: text };
  }

  if (!response.ok) {
    const message = payload && typeof payload === "object" && "error" in payload
      ? JSON.stringify((payload as WhopObject).error)
      : text;
    throw new Error(`Whop payment lookup failed (${response.status}): ${message}`);
  }

  return payload as WhopObject;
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
  ownerId: string;
  product: Product;
  billing: string;
  credits: number;
  paymentId: string;
  membershipId: string;
}) {
  if (!input.email) return { activated: false, reason: "missing_customer_email" };

  const profile = await profileByEmail(input.email, input.customerName);
  if (!profile || profile.id !== input.ownerId) return { activated: false, reason: "crelavo_user_not_found" };

  const supabase = supabaseAdmin();
  if(whopAtomicPurchaseEnabled()){
    return commitVerifiedWhopPurchase(supabase,{profile,product:input.product,billing:input.billing,credits:input.credits,paymentId:input.paymentId,membershipId:input.membershipId,source:"checkout_complete_fallback"});
  }
  const idempotencyKey = `whop:payment:${input.paymentId}`;
  const { data: existingEvent, error: existingError } = await supabase
    .from("credit_events")
    .select("id, amount, note, created_at")
    .eq("user_id", profile.id)
    .ilike("note", `%${idempotencyKey}%`)
    .maybeSingle();

  if (existingError) throw existingError;
  if (existingEvent) return { activated: false, reason: "already_processed", profile, existingEvent };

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
    idempotencyKey,
    `package=${input.product.id}`,
    `billing=${input.billing}`,
    `whop_payment=${input.paymentId}`,
    input.membershipId ? `membership=${input.membershipId}` : "",
    "source=checkout_complete_fallback"
  ].filter(Boolean).join(" | ");

  const { data: event, error: eventError } = await supabase
    .from("credit_events")
    .insert({ user_id: profile.id, type: "purchase", amount: input.credits, note })
    .select("id, type, amount, created_at")
    .single();

  if (eventError) throw eventError;
  return { activated: true, profile, balance, event, creditsAdded: input.credits };
}

export async function POST(request: Request) {
  try {
    const token=bearerTokenFromRequest(request);
    if(!token)return Response.json({ok:false,reason:"authentication_required"},{status:401});
    const auth=await supabaseAdmin().auth.getUser(token),owner=auth.data.user;
    if(auth.error||!owner?.id||!owner.email||!owner.email_confirmed_at)return Response.json({ok:false,reason:"verified_email_required"},{status:403});
    const limit=rateLimit({key:"whop-reconcile:"+owner.id,limit:5,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
    const body = await request.json().catch(() => ({}));
    const requestedPaymentId = clean(body.payment_id ?? body.paymentId ?? body.receipt_id);
    if (!/^pay_[A-Za-z0-9_-]{1,120}$/.test(requestedPaymentId)) {
      return Response.json({ ok: false, reason: "missing_or_invalid_payment_id" }, { status: 400 });
    }

    const payment = await retrieveWhopPayment(requestedPaymentId);
    const resolvedPaymentId = paymentId(payment);
    if (resolvedPaymentId !== requestedPaymentId) {
      return Response.json({ ok: false, reason: "payment_id_mismatch" }, { status: 400 });
    }

    if(customerEmail(payment)!==owner.email.trim().toLowerCase())return Response.json({ok:false,reason:"payment_owner_mismatch"},{status:403});
    if (!paymentSucceeded(payment)) {
      return Response.json({ ok: true, activated: false, reason: "payment_not_succeeded", status: paymentStatus(payment), substatus: paymentSubstatus(payment) });
    }

    const planId = planIdFromPayment(payment);
    const mappedPlan = whopProductForPlanId(planId);
    const product = mappedPlan ? findPaymentProduct(mappedPlan.productId) : null;
    const email = customerEmail(payment);
    const name = customerName(payment);
    const membershipReference = membershipId(payment);
    const analyticsProfile = email ? await profileByEmail(email, name) : null;
    if(analyticsProfile?.id!==owner.id)return Response.json({ok:false,reason:"payment_owner_review_required"},{status:403});
    await recordWhopAnalytics({ eventId: `reconcile:${resolvedPaymentId}`, eventType: "checkout_complete_fallback", paymentId: resolvedPaymentId, membershipId: membershipReference, customerId: firstString(payment.customer_id, payment.customerId), planId, productId: mappedPlan?.productId, userId: analyticsProfile?.id, ...whopReportedMoney(payment), status: paymentStatus(payment) || paymentSubstatus(payment) || "paid", billingReason: paymentBillingReason(payment) }).catch(() => undefined);

    const adminNotificationInput = {
      eventType: "checkout_complete_fallback",
      customerEmail: email,
      customerName: name,
      amountTotal: displayAmountInCents(paymentAmount(payment)),
      currency: paymentCurrency(payment),
      product: firstString(nestedObject(payment, "product").title, "whop"),
      productId: product?.id ?? mappedPlan?.productId ?? null,
      productName: product?.name ?? firstString(nestedObject(payment, "product").title) ?? null,
      billing: mappedPlan?.billing ?? null,
      billingReason: paymentBillingReason(payment),
      credits: product ? creditsForProduct(product, mappedPlan?.billing ?? "monthly") : null,
      sessionId: "checkout_complete_fallback",
      subscriptionId: membershipReference,
      paymentIntentId: resolvedPaymentId,
      status: paymentStatus(payment) || paymentSubstatus(payment)
    };

    if (!mappedPlan || !product) {
      const adminNotification = await sendAdminPaymentNotificationEmail(adminNotificationInput);
      return Response.json({ ok: true, activated: false, reason: "whop_plan_not_mapped", planId, adminNotification });
    }

    const activationDecision = shouldAddCredits(product, mappedPlan.billing, payment);
    if (!activationDecision.add) {
      const adminNotification = await sendAdminPaymentNotificationEmail(adminNotificationInput);
      return Response.json({ ok: true, activated: false, reason: activationDecision.reason, productId: product.id, adminNotification });
    }

    if(!verifiedWhopPurchase(payment,resolvedPaymentId))return Response.json({ok:true,activated:false,reason:"verified_payment_required"});
    const credits = creditsForProduct(product, mappedPlan.billing);
    const priorFulfillment=await readPaymentFulfillment(resolvedPaymentId);
    if(priorFulfillment){
      if(priorFulfillment.plan_id!==planId||(priorFulfillment.user_id&&priorFulfillment.user_id!==owner.id))return Response.json({ok:false,reason:"fulfillment_scope_conflict"},{status:409});
      if(priorFulfillment.status==="reversed"||priorFulfillment.status==="skipped")return Response.json({ok:true,activated:false,reason:"terminal_payment_record"});
      if(priorFulfillment.status==="fulfilled")return Response.json({ok:true,activated:false,reason:"already_processed",credits:priorFulfillment.credits});
    }
    const activation = await addCredits({
      email,
      customerName: name,
      ownerId: owner.id,
      product,
      billing: mappedPlan.billing,
      credits,
      paymentId: resolvedPaymentId,
      membershipId: membershipReference
    });
    const activationReason = (activation as { reason?: string }).reason;
    const activationProfile = (activation as { profile?: { id?: string } }).profile;
    await recordPaymentFulfillment({ paymentId: resolvedPaymentId, userId: activationProfile?.id ?? null, planId, productTitle: product.name, amountUsd: paymentAmount(payment), credits: activation.activated || activationReason === "already_processed" ? credits : 0, kind: "credits", status: activation.activated || activationReason === "already_processed" ? "fulfilled" : "pending_user", billingReason: paymentBillingReason(payment) || activationReason || null });
    if (activation.activated && activationProfile?.id) await recordCreditLedger({ userId: activationProfile.id, delta: credits, reason: "purchase", paymentId: resolvedPaymentId, note: `checkout reconciliation | package=${product.id} | billing=${mappedPlan.billing}` });
    const isAlreadyProcessed = (activation as { reason?: string }).reason === "already_processed";
    const adminNotification = isAlreadyProcessed
      ? { skipped: true, reason: "Payment already processed; admin notification not repeated." }
      : await sendAdminPaymentNotificationEmail(adminNotificationInput);

    if (activation.activated) {
      await sendCreditActivationEmail({
        to: email,
        customerName: name,
        credits,
        note: `${product.name} activated after Whop payment verification.`,
        receiptReference: resolvedPaymentId,
        invoiceReference: membershipReference || null,
        newBalance: typeof activation.balance?.balance === "number" ? activation.balance.balance : null
      });
    }

    // Only use the provider's explicit USD amount for ad revenue; never infer
    // revenue from credit quantities, plan prices or cents heuristics.
    const purchaseConversion = (activation.activated || isAlreadyProcessed)
      ? verifiedWhopPurchase(payment, resolvedPaymentId)
      : null;

    return Response.json({ ok: true, ...activation, productId: product.id, billing: mappedPlan.billing, credits, adminNotification, purchaseConversion });
  } catch (error) {
    return Response.json({ ok: false, reason: "reconcile_failed" }, { status: 400 });
  }
}
