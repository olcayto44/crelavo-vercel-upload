"use client";

import { readAdsChoice, readConsentedClick } from "@/lib/ads-click-consent";
import { supabaseBrowser } from "@/lib/supabase";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

type ReconcileState = "idle" | "checking" | "success" | "info" | "error";

declare global {
  interface Window {
    dataLayer: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const GOOGLE_ADS_CONVERSION_ID = "AW-18425668664";
const GOOGLE_ADS_PURCHASE_LABEL = "P87ZCLrf5-4cELjIhdJE";
const GOOGLE_ADS_FREE_TRIAL_LABEL = "9NfFCPW8gfAcELjIhdJE";

export function WhopPaymentReconcileStatus() {
  const searchParams = useSearchParams();
  const paymentId = searchParams.get("payment_id") || searchParams.get("receipt_id") || "";
  const checkoutStatus = searchParams.get("checkout_status") || searchParams.get("status") || "";
  const [state, setState] = useState<ReconcileState>(paymentId ? "checking" : "idle");
  const [message, setMessage] = useState("");
  const conversionSentRef = useRef("");

  function sendConversion(label: string, amount?: { value: number; currency: "USD" }) {
    if (readAdsChoice() !== "granted" || !/^pay_[A-Za-z0-9_-]{1,120}$/.test(paymentId) || conversionSentRef.current === `${label}:${paymentId}` || typeof window.gtag !== "function") return;
    // Google deduplicates the transaction_id; also avoid re-enqueueing on a browser reload.
    const sentKey = "crelavo_ads_sent_v1:" + label + ":" + paymentId;
    try { if (sessionStorage.getItem(sentKey)) return; } catch { /* browser storage may be disabled */ }
    window.gtag("event", "conversion", {
      send_to: `${GOOGLE_ADS_CONVERSION_ID}/${label}`,
      transaction_id: paymentId,
      ...(amount ?? {})
    });
    conversionSentRef.current = `${label}:${paymentId}`;
    try { sessionStorage.setItem(sentKey,"1"); } catch { /* transaction_id still deduplicates */ }
  }

  function sendPurchaseConversion(raw: unknown) {
    if (!raw || typeof raw !== "object") return;
    const amount = raw as { transactionId?: unknown; value?: unknown; currency?: unknown };
    if (amount.transactionId !== paymentId || amount.currency !== "USD"
      || typeof amount.value !== "number" || !Number.isFinite(amount.value) || amount.value <= 0) return;
    sendConversion(GOOGLE_ADS_PURCHASE_LABEL, { value: amount.value, currency: "USD" });
    // Independently validate the matching consented click without changing the
    // existing checkout, browser conversion, or credit result.
    void validateReturnAttribution();
  }

  async function validateReturnAttribution() {
    try {
      const click = readConsentedClick();
      if (!click || readAdsChoice() !== "granted") return;
      const key = "crelavo_ads_validation:" + paymentId;
      if (sessionStorage.getItem(key)) return;
      const {data} = await supabaseBrowser().auth.getSession();
      if (!data.session?.access_token || readAdsChoice() !== "granted") return;
      const response = await fetch("/api/whop/ads-attribution",{
        method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+data.session.access_token},
        body:JSON.stringify({paymentId,click,consent:true})
      });
      const result = await response.json().catch(()=>null);
      if (response.ok && result?.result === "validated_only") sessionStorage.setItem(key,"1");
    } catch { /* Advertising validation must never block a purchase. */ }
  }

  function sendFreeTrialConversion() {
    sendConversion(GOOGLE_ADS_FREE_TRIAL_LABEL);
  }

  useEffect(() => {
    if (!paymentId || !["success", "succeeded", "paid", ""].includes(checkoutStatus.toLowerCase())) return;

    let cancelled = false;
    setState("checking");
    setMessage("Verifying your payment and updating Crelavo credits...");

    supabaseBrowser().auth.getSession().then(({data,error})=>{
      if(error||!data.session?.access_token)throw Error("Sign in with the email used for checkout to verify your credits. The payment webhook is independent.");
      return fetch("/api/whop/reconcile-payment", {
        method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+data.session.access_token},
        body:JSON.stringify({payment_id:paymentId}),cache:"no-store"
      });
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || payload.reason || "Payment verification failed.");
        return payload;
      })
      .then((payload) => {
        if (cancelled) return;
        if (payload.activated) {
           sendPurchaseConversion(payload.purchaseConversion);
           setState("success");
          setMessage(`Payment verified. ${payload.credits ?? ""} credits were added to your Crelavo account.`.trim());
          return;
        }
        if (payload.reason === "already_processed") {
           sendPurchaseConversion(payload.purchaseConversion);
           setState("success");
          setMessage("Payment verified. Credits for this payment were already applied to your account.");
          return;
        }
        if (payload.reason === "free_trial_started_no_full_credits") {
          sendFreeTrialConversion();
          setState("info");
          setMessage("Your free 24-hour Whop trial is active. Downloads stay controlled during trial; if you do not cancel within 24 hours, Whop automatically starts the monthly subscription, and full Business credits are added after the paid subscription payment is confirmed.");
          return;
        }
        if (payload.reason === "preview_setup_payment_no_full_credits") {
          setState("info");
          setMessage("Payment verified. This is a non-refundable 24-hour preview/setup payment. Downloads stay closed during preview; if you do not cancel within 24 hours, Whop automatically charges the selected plan, and full subscription credits are added after the main subscription payment is confirmed.");
          return;
        }
        setState("info");
        setMessage("Payment verified. If credits or service access do not appear shortly, contact support with your payment ID.");
      })
      .catch((error) => {
        if (cancelled) return;
        setState("error");
        setMessage(error instanceof Error ? error.message : "Payment verification failed. Contact support with your payment ID.");
      });

    return () => { cancelled = true; };
  }, [paymentId, checkoutStatus]);

  if (!paymentId || state === "idle") return null;

  const color = state === "error" ? "#fca5a5" : state === "success" ? "#86efac" : "var(--muted)";

  return (
    <>
      <div className="card" style={{ marginTop: 16, borderColor: state === "error" ? "rgba(248,113,113,.45)" : "rgba(148,163,184,.25)" }}>
      <p style={{ color, margin: 0 }}>{message || "Checking payment status..."}</p>
      <p style={{ color: "var(--muted)", margin: "8px 0 0", fontSize: 13 }}>Payment ID: {paymentId}</p>
      </div>
    </>
  );
}
