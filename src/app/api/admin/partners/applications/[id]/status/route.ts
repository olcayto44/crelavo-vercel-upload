import { requireAdminPermission } from "@/lib/admin-guard";
import { supabaseAdmin } from "@/lib/supabase";

const allowedStatuses = ["pending", "contacted", "approved", "rejected", "approved_pending_code", "live", "paused"];

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => ({}));

  const access = await requireAdminPermission(request, "growth", body);
  if (!access.ok) return access.response;

  const status = String(body.status ?? "").trim();
  const adminNotes = String(body.admin_notes ?? body.adminNotes ?? "").trim();

  if (!allowedStatuses.includes(status)) {
    return Response.json({ error: "Invalid partner application status." }, { status: 400 });
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return Response.json({ error: "SUPABASE_SERVICE_ROLE_KEY is required to update partner application status." }, { status: 503 });
  }

  try {
    const db=supabaseAdmin();
    const current=await db.from("partner_profiles").select("id,status,partner_code").eq("application_id",id).maybeSingle();
    if(current.error)throw Error("partner_profile_review_required");
    if(status==="live"){
      if(!current.data||!["approved_pending_code","active","live","paused"].includes(current.data.status))return Response.json({error:"Create the approved partner profile before marking it live."},{status:409});
      const links=await db.from("partner_referral_links").select("id",{count:"exact",head:true}).eq("partner_profile_id",current.data.id).eq("partner_code",current.data.partner_code).eq("status","active");
      if(links.error||!links.count)return Response.json({error:"Active referral links are required."},{status:409});
    }
    // Both the application and the profile must be live for an automatic
    // commission candidate. Any partial write therefore fails closed.
    if(current.data&&status!=="live"){
      const nextProfile=status==="rejected"?"rejected":status==="paused"?"paused":"approved_pending_code";
      const sync=await db.from("partner_profiles").update({status:nextProfile}).eq("id",current.data.id).eq("status",current.data.status).select("id").maybeSingle();
      if(sync.error||!sync.data)throw Error("partner_profile_status_conflict");
    }
    const update = {
      status,
      admin_notes: adminNotes || null,
      reviewed_at: ["approved", "rejected", "approved_pending_code", "live", "paused"].includes(status) ? new Date().toISOString() : null
    };

    const { data, error } = await db
      .from("partner_applications")
      .update(update)
      .eq("id", id)
      .select("id,full_name,email,status,admin_notes,reviewed_at,updated_at")
      .single();

    if (error) throw error;
    if(status==="live"&&current.data){
      const sync=await db.from("partner_profiles").update({status:"live"}).eq("id",current.data.id).eq("status",current.data.status).select("id").maybeSingle();
      if(sync.error||!sync.data)throw Error("partner_profile_status_conflict");
    }

    return Response.json({ application: data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update partner application status.";
    return Response.json({ error: message }, { status: 500 });
  }
}
