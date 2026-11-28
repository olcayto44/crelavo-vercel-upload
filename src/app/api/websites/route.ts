import { requireVerifiedRequestUser, supabaseAdmin } from "@/lib/supabase";
export async function GET(request: Request) {
  const userId = new URL(request.url).searchParams.get("user_id") ?? "";
  if (!userId) return Response.json({ error: "user_required" }, { status: 401 });
  const verified = await requireVerifiedRequestUser(request, userId); if (!verified.ok) return verified.response;
  const { data, error } = await supabaseAdmin().from("production_requests").select("id,title,status,updated_at,phase:output_json->websiteAssistant->>phase,planHash:output_json->websiteAssistant->>planHash,approvedHash:output_json->websiteAssistant->>approvedHash,estimated_credits").eq("user_id", userId).eq("production_type", "website").order("updated_at", { ascending: false }).limit(50);
  if (error) return Response.json({ error: "website_list_failed" }, { status: 502 });
  const websites=(data??[]).map(({approvedHash,estimated_credits,phase,planHash,...row})=>({...row,phase:typeof phase==="string"?phase:null,resume:typeof planHash==="string"&&/^[a-f0-9]{64}$/.test(planHash)&&["approved","reserved","awaiting_payment"].includes(phase??"")&&approvedHash===planHash&&Number.isSafeInteger(estimated_credits)&&estimated_credits>0?{planHash,credits:estimated_credits}:null}));
  return Response.json({ websites }, { headers: { "Cache-Control": "no-store" } });
}
