import "server-only";
import {supabaseAdmin} from "@/lib/supabase";
// No clean payment inference from an empty/missing event journal.
export async function assertBusinessPaymentJournalClear(paymentId:string,membershipId:string){
 const r=await supabaseAdmin().rpc("business_payment_journal_clear",{p_payment:paymentId,p_membership:membershipId});
 if(r.error||r.data!==true)throw Error("business_payment_journal_review_required");
}
export async function assertBusinessDownloadPaymentClear(owner:string,paymentId:string){
 const r=await supabaseAdmin().from("business_creative_terms").select("membership_id,status").eq("user_id",owner).eq("payment_id",paymentId).maybeSingle();
 if(r.error||!r.data||r.data.status!=="active"||typeof r.data.membership_id!=="string")throw Error("business_payment_journal_review_required");
 await assertBusinessPaymentJournalClear(paymentId,r.data.membership_id);
}
