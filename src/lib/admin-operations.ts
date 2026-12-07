import { supabaseAdmin } from "@/lib/supabase";

export async function readPaymentFulfillment(paymentId:string) {
  const {data,error}=await supabaseAdmin().from("payment_fulfillments").select("id,whop_payment_id,user_id,plan_id,credits,kind,status").eq("whop_payment_id",paymentId).maybeSingle();
  if(error)throw error;
  return data;
}

export async function recordPaymentFulfillment(input: {
  paymentId: string;
  userId?: string | null;
  planId: string;
  productTitle: string;
  amountUsd?: number | null;
  credits: number;
  kind: "credits" | "pro_flag" | "service" | "skipped_preview";
  status: "pending_user" | "fulfilled" | "skipped" | "reversed";
  billingReason?: string | null;
}) {
  if (!input.paymentId || !input.planId) return null;
  const db=supabaseAdmin();
  const row={whop_payment_id:input.paymentId,user_id:input.userId??null,plan_id:input.planId,product_title:input.productTitle,amount_usd:Number(input.amountUsd??0),credits:input.credits,kind:input.kind,status:input.status,billing_reason:input.billingReason??null,updated_at:new Date().toISOString()};
  // Insert only. A replay cannot overwrite a terminal record or change its owner.
  const inserted=await db.from("payment_fulfillments").upsert(row,{onConflict:"whop_payment_id",ignoreDuplicates:true}).select("id,whop_payment_id,status").maybeSingle();
  if(inserted.error)throw inserted.error;
  if(inserted.data)return inserted.data;
  const existing=await readPaymentFulfillment(input.paymentId);
  if(!existing||existing.plan_id!==input.planId||(existing.user_id&&existing.user_id!==input.userId))throw Error("fulfillment_scope_conflict");
  if(existing.status!=="pending_user"||input.status!=="fulfilled"||!input.userId||input.kind!=="credits"||existing.kind!=="credits")return existing;
  // Promote only the exact pending row, with an atomic state and owner comparison.
  let update=db.from("payment_fulfillments").update({user_id:input.userId,credits:input.credits,status:"fulfilled",updated_at:row.updated_at}).eq("id",existing.id).eq("status","pending_user").eq("plan_id",input.planId).eq("kind","credits");
  update=existing.user_id?update.eq("user_id",existing.user_id):update.is("user_id",null);
  const result=await update.select("id,whop_payment_id,status").maybeSingle();
  if(result.error)throw result.error;
  return result.data??await readPaymentFulfillment(input.paymentId);
}

export async function recordCreditLedger(input: {
  userId: string;
  delta: number;
  reason: "purchase" | "spend" | "refund" | "admin" | "reverse";
  paymentId?: string | null;
  jobId?: string | null;
  note?: string | null;
}) {
  if (!input.userId || !input.delta) return null;
  const supabase = supabaseAdmin();
  if (input.paymentId) {
    const { data: existing } = await supabase
      .from("credit_ledger")
      .select("id")
      .eq("whop_payment_id", input.paymentId)
      .eq("reason", input.reason)
      .maybeSingle();
    if (existing) return existing;
  }
  const { data, error } = await supabase
    .from("credit_ledger")
    .insert({
      user_id: input.userId,
      delta: input.delta,
      reason: input.reason,
      whop_payment_id: input.paymentId ?? null,
      job_id: input.jobId ?? null,
      note: input.note ?? null,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data;
}
