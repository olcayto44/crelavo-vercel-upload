import { requireVerifiedRequestUser, supabaseAdmin } from "@/lib/supabase";

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    const parts = [record.message, record.details, record.hint, record.code]
      .filter((value): value is string => typeof value === "string" && value.length > 0);
    if (parts.length > 0) return parts.join(" | ");
  }
  return fallback;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const productionId = String(body.production_id ?? "").trim();
    const userId = String(body.user_id ?? "").trim();
    const selectedOption = String(body.selected_option ?? "").trim();
    const extraCredits = Number(body.extra_credits ?? 0);

    if (!productionId || !userId || !selectedOption) {
      return Response.json({ error: "production_id, user_id and selected_option are required." }, { status: 400 });
    }

    const verified = await requireVerifiedRequestUser(request, userId);
    if (!verified.ok) return verified.response;
    if(!Number.isSafeInteger(extraCredits)||extraCredits<0)return Response.json({error:"invalid_extra_credits"},{status:400});
    // Browser-provided extra charges cannot be trusted; paid approval requires a server-priced atomic coordinator.
    if(extraCredits>0)return Response.json({error:"paid_approval_requires_reconciliation"},{status:409});
    const supabase = supabaseAdmin();

    const { data: production, error: productionError } = await supabase
      .from("production_requests")
      .select("id, user_id, approval_status, approval_options, status, reserved_credits, extra_credit_required, updated_at")
      .eq("id", productionId)
      .eq("user_id", userId)
      .single();

    if (productionError) throw productionError;
    if (!production) return Response.json({ error: "Production not found." }, { status: 404 });

    if(Number(production.extra_credit_required??0)>0)return Response.json({error:"paid_approval_requires_reconciliation"},{status:409});
    if(production.approval_status!=="pending"||!["pending","queued","awaiting_approval"].includes(String(production.status)))return Response.json({error:"approval_not_pending"},{status:409});
    const allowed=Array.isArray(production.approval_options)?production.approval_options.filter((v:unknown):v is string=>typeof v==="string"&&v.length>0&&v.length<=500):[];
    if(selectedOption.length>500||allowed.filter(v=>v===selectedOption).length!==1)return Response.json({error:"approval_option_unverified"},{status:409});

    const { data, error } = await supabase
      .from("production_requests")
      .update({
        approval_status: "answered",
        approval_answer: {
          selectedOption,
          extraCredits,
          answeredAt: new Date().toISOString()
        },
        extra_credit_required: 0,
        generation_status: "generation_ready_after_member_choice",
        updated_at: new Date().toISOString()
      })
      .eq("id", productionId)
      .eq("user_id",userId)
      .eq("updated_at",production.updated_at)
      .eq("approval_status","pending")
      .eq("status",production.status)
      .select("*")
      .maybeSingle();

    if (error) throw error;

    if(!data)return Response.json({error:"approval_changed"},{status:409});
    return Response.json({ production: data });
  } catch (error) {
    return Response.json({ error: errorMessage(error, "Could not save approval decision") }, { status: 500 });
  }
}
