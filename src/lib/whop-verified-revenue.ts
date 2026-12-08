// Whop legacy numeric and current structured money are in major currency units.
// Never infer advertising revenue from catalogue prices or credit quantities.
type Payment = Record<string, unknown>;
const isMoney = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;
function money(value:unknown,expectedCurrency:string):number|null {
  if(isMoney(value))return value;
  if(!value||typeof value!=="object"||Array.isArray(value))return null;
  const m=value as Record<string,unknown>;
  if(typeof m.currency!=="string"||m.currency.toLowerCase()!==expectedCurrency.toLowerCase()||typeof m.amount!=="string"||!/^\d{1,12}(\.\d{1,8})?$/.test(m.amount))return null;
  const n=Number(m.amount);
  return isMoney(n)?n:null;
}
export function whopReportedMoney(payment: Payment): { amount: number | null; currency: string | undefined } {
  const usd=money(payment.usd_total,"usd");
  if(usd!==null)return {amount:usd,currency:"usd"};
  if(typeof payment.currency==="string"&&/^[a-z]{3}$/i.test(payment.currency)){
    const currency=payment.currency.toLowerCase(),total=money(payment.total,currency);
    if(total!==null)return {amount:total,currency};
  }
  return {amount:null,currency:undefined};
}
// Only use explicit post-fee provider evidence; never infer net proceeds from gross revenue.
export function whopReportedNetMoney(payment:Payment){
  const net=payment.amount_after_fees;
  if(!net||typeof net!=="object"||Array.isArray(net))return null;
  const currency=(net as Record<string,unknown>).currency;
  if(typeof currency!=="string"||!/^[a-z]{3}$/i.test(currency))return null;
  const amount=money(net,currency);
  return amount===null?null:{amount,currency:currency.toLowerCase()};
}
// Only call with an authenticated provider response or signature-verified webhook.
// This does not authorize advertising consent or a customer credit grant.
export function verifiedWhopPurchase(payment: Payment, expectedPaymentId: string, now = Date.now()) {
  if (!/^pay_[A-Za-z0-9_-]{1,120}$/.test(expectedPaymentId) || payment.id !== expectedPaymentId) return null;
  if (payment.status !== "paid" || payment.substatus !== "succeeded") return null;
  if (payment.auto_refunded === true || payment.refunded_at != null || payment.dispute_created_at != null || payment.dispute_alerted_at != null) return null;
  if (payment.refunded_amount != null) {
    const refund=payment.refunded_amount;
    const currency=typeof payment.currency==="string"?payment.currency:"usd";
    const value=money(refund,currency);
    if(value===null||value!==0)return null;
  }
  if (Array.isArray(payment.disputes) && payment.disputes.length) return null;
  if (typeof payment.paid_at !== "string") return null;
  const paidAt = Date.parse(payment.paid_at);
  if (!Number.isFinite(paidAt) || paidAt > now) return null;
  const usd=money(payment.usd_total,"usd");
  if (usd===null||usd<=0) return null;
  return { transactionId: expectedPaymentId, value:usd, currency:"USD" as const, paidAt:new Date(paidAt).toISOString() };
}
