// Whop v1 reports monetary values in major currency units. Never infer an
// advertising conversion from plan prices, credit counts or amount heuristics.
type Payment = Record<string, unknown>;
const isMoney = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

export function whopReportedMoney(payment: Payment): { amount: number | null; currency: string | undefined } {
  if (isMoney(payment.usd_total)) return { amount: payment.usd_total, currency: "usd" };
  if (isMoney(payment.total) && typeof payment.currency === "string" && /^[a-z]{3}$/i.test(payment.currency)) {
    return { amount: payment.total, currency: payment.currency.toLowerCase() };
  }
  return { amount: null, currency: undefined };
}

// Only call this with a payment retrieved from the authenticated provider API
// or a signature-verified webhook. It does not authorize advertising consent.
export function verifiedWhopPurchase(payment: Payment, expectedPaymentId: string, now = Date.now()) {
  if (!/^pay_[A-Za-z0-9_-]{1,120}$/.test(expectedPaymentId) || payment.id !== expectedPaymentId) return null;
  if (payment.status !== "paid" || payment.substatus !== "succeeded") return null;
  if (payment.auto_refunded === true || payment.refunded_at != null) return null;
  if (payment.refunded_amount != null && (!isMoney(payment.refunded_amount) || payment.refunded_amount > 0)) return null;
  if (Array.isArray(payment.disputes) && payment.disputes.length) return null;
  if (typeof payment.paid_at !== "string") return null;
  const paidAt = Date.parse(payment.paid_at);
  if (!Number.isFinite(paidAt) || paidAt > now) return null;
  if (!isMoney(payment.usd_total) || payment.usd_total <= 0) return null;
  return { transactionId: expectedPaymentId, value: payment.usd_total, currency: "USD" as const, paidAt: new Date(paidAt).toISOString() };
}
