import { verifiedWhopPurchase } from "./whop-verified-revenue.ts";
import type { VerifiedAdsPurchase } from "./google-ads-data-manager.ts";

const MAX_AGE = 30 * 86400000;
type Row = Record<string, unknown>;
const object = (value: unknown): Row => value && typeof value === "object" && !Array.isArray(value) ? value as Row : {};
const email = (value: unknown) => typeof value === "string" ? value.trim().toLowerCase() : "";
export function buildVerifiedReturnAttribution(input: {
  payment: Row; paymentId: string; verifiedUserEmail: string; allowedPlanIds: readonly string[];
  click: unknown; consent: unknown; now?: number;
}): VerifiedAdsPurchase | null {
  const now = input.now ?? Date.now();
  const {payment} = input;
  const purchase = verifiedWhopPurchase(payment,input.paymentId,now);
  if (!purchase || input.consent !== true) return null;
  const customerEmail = email(object(payment.user).email);
  if (!customerEmail || customerEmail !== email(input.verifiedUserEmail)) return null;
  if (object(payment.company).id !== "biz_NzUNLBa0iKX4KW") return null;
  const planId = object(payment.plan).id;
  if (typeof planId !== "string" || !input.allowedPlanIds.includes(planId)) return null;
  // Renewals and ambiguous subscription charges are not new acquisitions.
  if (payment.billing_reason !== "subscription_create" && payment.billing_reason !== "one_time") return null;
  const click = object(input.click);
  const kind = click.kind;
  if (kind !== "gclid" && kind !== "gbraid" && kind !== "wbraid") return null;
  if (typeof click.id !== "string" || !/^[A-Za-z0-9_-]{1,512}$/.test(click.id)) return null;
  if (typeof click.capturedAt !== "number" || !Number.isFinite(click.capturedAt) || click.capturedAt > Date.parse(purchase.paidAt)) return null;
  if (click.expiresAt !== click.capturedAt + MAX_AGE || now >= click.expiresAt) return null;
  return {
    transactionId: purchase.transactionId,
    eventTimestamp: purchase.paidAt,
    valueUsd: purchase.value,
    adUserDataConsent: true,
    adPersonalizationConsent: false,
    [kind]: click.id,
  };
}
