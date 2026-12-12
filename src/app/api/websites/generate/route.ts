import { generateWebsiteArtifact } from "@/lib/website-engine";
import { validateWebsiteQuality, WebsiteQualityError, type WebsiteGeneratedFile, type WebsiteScope } from "@/lib/providers/openai";


import { hasProviderEnv } from "@/lib/providers/env";

import { clientIpFromRequest, rateLimit, rateLimitResponse, rejectSuspiciousText } from "@/lib/security";
import { validateProductionSafety } from "@/lib/content-safety";
import { requireVerifiedRequestUser, supabaseAdmin } from "@/lib/supabase";

import {bearerTokenFromRequest} from "@/lib/supabase";
import {getCategory} from "@/lib/crelavo/categoryCatalog";
import {websitePaidProductionEnabled,websitePaidAccountAllowed,websiteAdminPilotEnabled} from "@/lib/assistant-work/website-paid-production";

const MAX_BRIEF_LENGTH = 6000;

// This read-only endpoint advertises the actual server mode; the form never
// assumes that a failed paid quote may fall back to the legacy generator.
export async function GET(request:Request){
 const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
 try{
  const token=bearerTokenFromRequest(request);if(!token)return reply({ok:false,code:"sign_in"},401);
  const {data,error}=await supabaseAdmin().auth.getUser(token);
  if(error||!data.user?.email_confirmed_at)return reply({ok:false,code:"verified_account_required"},403);
  const paid=(process.env.VERCEL_ENV==="production"&&process.env.CRELAVO_WEBSITE_ATOMIC_PAID_ENABLED==="true")||(websiteAdminPilotEnabled()&&websitePaidAccountAllowed(data.user));
  const packs=(getCategory("website")?.packs??[]).filter(p=>typeof p.credits==="number"&&p.credits>0&&!/admin|commerce|checkout/i.test(p.label)).map(p=>({id:p.id,label:p.label,credits:p.credits}));
  return reply({ok:true,mode:paid?"paid":"legacy",available:!paid||websitePaidProductionEnabled()&&websitePaidAccountAllowed(data.user),packs});
 }catch{return reply({ok:false,code:"website_status_unavailable"},503)}
}


function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Website generation failed.";
}

function cleanList(value: unknown) {
  return Array.isArray(value) ? value.map((item) => String(item ?? "").trim()).filter(Boolean).slice(0, 20) : String(value ?? "").split(",").map((item) => item.trim()).filter(Boolean).slice(0, 20);
}

export async function POST(request: Request) {
  // A paid Website launch must never leave the historical zero-credit generator
  // as an alternate public path. The route remains unchanged until that launch.
  if (process.env.VERCEL_ENV === "production" &&
      process.env.CRELAVO_WEBSITE_ATOMIC_PAID_ENABLED === "true") {
    return Response.json({
      error: "website_paid_studio_required",
      message: "Use the Website Builder assistant to review and approve a credit-backed website plan.",
    }, { status: 409, headers: { "Cache-Control": "no-store" } });
  }
  const limit = rateLimit({ key: `website-generate:${clientIpFromRequest(request)}`, limit: 5, windowMs: 15 * 60 * 1000 });
  if (!limit.allowed) return rateLimitResponse(limit.resetAt);
  try {
    const body = await request.json();
    const userId = String(body.user_id ?? "").trim();
    const userEmail = String(body.user_email ?? "").trim().toLowerCase();
    if (!userId || !userEmail) return Response.json({ error: "user_required" }, { status: 401 });
    const verified = await requireVerifiedRequestUser(request, userId);
    if (!verified.ok) return verified.response;
    if(websiteAdminPilotEnabled()){
      const token=bearerTokenFromRequest(request);
      const auth=token?await supabaseAdmin().auth.getUser(token):null;
      if(!auth||auth.error||auth.data.user?.id!==userId)return Response.json({error:"verified_account_required"},{status:403});
      if(websitePaidAccountAllowed(auth.data.user))return Response.json({error:"website_paid_studio_required"},{status:409,headers:{"Cache-Control":"no-store"}});
    }

    const brief = String(body.brief ?? "").trim().slice(0, MAX_BRIEF_LENGTH);
    const brand = String(body.brand ?? "").trim().slice(0, 160);
    const siteType = String(body.site_type ?? "").trim().slice(0, 120);
    const requestedScope = String(body.site_scope ?? body.scope ?? "marketing_website").trim();
    const scope: WebsiteScope = requestedScope === "website_with_admin" ? "website_with_admin" : "marketing_website";
    const audience = String(body.audience ?? "").trim().slice(0, 500);
    const style = String(body.style ?? "").trim().slice(0, 500);
    const pages = cleanList(body.pages);
    const features = cleanList(body.features);
    if (!brief || !siteType || !brand || !audience || !style) return Response.json({ error: "brief_site_type_brand_audience_style_required", message: "Brief, site type, brand/product, target audience and style are required." }, { status: 400 });
    if (brief.length < 20) return Response.json({ error: "brief_too_short" }, { status: 400 });
    const suspicious = rejectSuspiciousText([brief, siteType, brand, audience, style, pages.join(","), features.join(",")]);
    if (!suspicious.ok) return Response.json({ error: suspicious.message }, { status: 400 });
    const safety = validateProductionSafety([brief, siteType, brand, audience, style]);
    if (!safety.ok) return Response.json({ error: safety.message }, { status: 400 });

    const supabase = supabaseAdmin();
    const { data: production, error: insertError } = await supabase.from("production_requests").insert({
      user_id: userId,
      production_type: "website",
      package_id: "website_builder",
      title: `${brand} website`,
      prompt: brief,
      status: "in_production",
      generation_status: "provider_generating",
      estimated_credits: 0,
      reserved_credits: 0,
      request_metadata: { source: "website_builder", siteType, scope, brand, audience, pages, features, style, provider: hasProviderEnv("openai") ? "openai_copy_only" : "deterministic_template" },
      input_json: { brief, siteType, scope, brand, audience, pages, features, style },
      output_json: { provider: hasProviderEnv("openai") ? "openai_copy_only" : "deterministic_template", providerStatus: "generating", scope }
    }).select("*").single();
    if (insertError || !production) throw insertError ?? new Error("Website production record could not be created.");

    try {
      const generated = await generateWebsiteArtifact({ brief, siteType, scope, brand, audience, pages, features, style, locale: String(body.locale ?? "en") }, String(production.id));
      const plan = generated.plan;
      // Website source files are private production outputs. They are embedded
      // in the owner-scoped production record and served through authenticated
      // preview / ZIP routes; never upload them to a public asset bucket.
      const storedFiles = generated.files;
      const websiteContent = { ...generated.websiteContent, pages };
      const outputJson = { plan, pageManifest: generated.pageManifest, websiteContent, websiteContentUpdatedAt: new Date().toISOString(), provider: hasProviderEnv("openai") ? "openai_copy_only" : "deterministic_template", providerModel: hasProviderEnv("openai") ? (process.env.OPENAI_WEBSITE_MODEL || process.env.OPENAI_ASSISTANT_MODEL || "gpt-4o-mini") : null, providerStatus: "succeeded", generatedAt: new Date().toISOString(), siteTitle: generated.siteTitle, framework: generated.framework, scope, websiteFiles: storedFiles };
      const { data: completed, error: updateError } = await supabase.from("production_requests").update({ status: "ready", generation_status: "completed", preview_url: `/api/productions/${production.id}/delivery?file=preview`, delivery_link: `/api/productions/${production.id}/delivery?file=zip`, delivery_zip_url: `/api/productions/${production.id}/delivery?file=zip`, source_files_url: `/api/productions/${production.id}/delivery?file=source`, readme_url: `/api/productions/${production.id}/delivery?file=readme`, output_json: outputJson, updated_at: new Date().toISOString() }).eq("id", production.id).select("*").single();
      if (updateError || !completed) throw updateError ?? new Error("Website production could not be finalized.");
      return Response.json({ plan, production: completed, outputs: { previewUrl: completed.preview_url, zipUrl: completed.delivery_zip_url, sourceUrl: completed.source_files_url, readmeUrl: completed.readme_url, scope } });
    } catch (error) {
      await supabase.from("production_requests").update({ status: "failed", generation_status: "failed", output_json: { provider: "openai", providerStatus: "failed", error: errorMessage(error) }, admin_notes: errorMessage(error), updated_at: new Date().toISOString() }).eq("id", production.id);
      throw error;
    }
  } catch (error) {
        if (error instanceof WebsiteQualityError) return Response.json({ error: error.code, message: "Generated website failed the deterministic quality gate.", missing: error.missing }, { status: 422 });
    return Response.json({ error: "website_generation_failed", message: errorMessage(error) }, { status: 502 });
  }
}

