import { resolveReplyLanguage } from "@/lib/assistant-work/chat-language";
import { translateWorkspaceText } from "@/lib/assistant-work/workspace-i18n";
import { resolveWorkspaceCategory, studioHandoff } from "@/lib/assistant-work/workspace-chat";
import { converseWorkspacePlan } from "@/lib/assistant-work/conversation";
import { handleWebsiteAssistant } from "@/lib/assistant-work/website";
import { executePaidWebsiteProduction } from "@/lib/assistant-work/website-paid-production";
import { clientIpFromRequest, rateLimit, rateLimitResponse, rejectSuspiciousText } from "@/lib/security";
import { NextRequest, NextResponse } from "next/server";
import { handleAssistantWork, quote } from "@/lib/assistant-work/core";
import { GET as creditsGet } from "@/app/api/credits/route";
import { POST as creditsSpend } from "@/app/api/credits/spend/route";
import {
  isLocalCategory,
  isCopyLayoutColorOnly as isLocalCopyOnly,
  runLocalEngine,
} from "@/lib/assistant-work/runLocalEngine";
import {
  engineConfigured,
  getCategoryEngine,
  runMediaEngine,
  isCopyLayoutColorOnly,
} from "@/lib/assistant-work/runMediaEngine";
import { bearerTokenFromRequest, supabaseAdmin } from "@/lib/supabase";
import { runVideoClippingPipeline } from "@/lib/pipelines/video-clipping-pipeline";
import { mirrorProviderAsset } from "@/lib/providers/storage";
import { getCategory as getCatalogCategory } from "@/lib/crelavo/categoryCatalog";

export const runtime = "nodejs";
export const maxDuration = 120;
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const out = await handleAssistantWork(req, { action: "balance" });
  return NextResponse.json(out.payload, { status: out.status });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));

  if (body && typeof body === "object" && typeof body.prompt === "string") {
    const token = bearerTokenFromRequest(req);
    if (!token) {
      return NextResponse.json(
        { ok: false, spend: false, code: "sign_in", message: "Sign in to start production." },
        { status: 401 },
      );
    }

    const supabase = supabaseAdmin();
    const { data, error } = await supabase.auth.getUser(token);
    const user = data.user;
    if (error || !user) {
      return NextResponse.json(
        { ok: false, spend: false, code: "sign_in", message: "Sign in to start production." },
        { status: 401 },
      );
    }

    const requestedCategory = String(body.category || "").trim().toLowerCase();
    const requestedType = String(body.type || "");
    const category = resolveWorkspaceCategory(requestedCategory, requestedType, String(body.prompt || ""));
    const prompt = String(body.prompt || "").trim();
    const type = category === "website" ? "Website" : requestedType;
    const scene = String(body.scene || "01");
    const action = String(body.action || "revise");
    const extras = body.extras && typeof body.extras === "object" ? body.extras as Record<string,string> : {};
    if (category === "website") {
      // Studio's existing plan approval stays intact; paid rendering goes ONLY
      // through the independent, fail-closed atomic credit coordinator.
      if (action === "render" || body.render === true) {
        if (!user.email_confirmed_at) return NextResponse.json({ok:false,spend:false,code:"verified_account_required"},{status:403});
        if(req.headers.get("origin")!==new URL(req.url).origin)return NextResponse.json({ok:false,spend:false,code:"invalid_origin"},{status:403});
        // Apply the same bounded, authenticated input controls on Studio render as
        // on the standalone paid-render endpoint before any database operation.
        if (JSON.stringify(body).length > 4096)
          return NextResponse.json({ ok: false, code: "website_render_request_too_large" }, { status: 413 });
        const renderLimit = rateLimit({
          key: `website-paid-render:${user.id}:${clientIpFromRequest(req)}`,
          limit: 10, windowMs: 15 * 60 * 1000,
        });
        if (!renderLimit.allowed) return rateLimitResponse(renderLimit.resetAt);
        const outcome = await executePaidWebsiteProduction({
          productionId: body.productionId, planHash: body.planHash,
        }, { id: user.id, email:user.email,email_confirmed_at:user.email_confirmed_at });
        if (outcome.status !== 200)
          return NextResponse.json(outcome.payload, {
            status: outcome.status, headers: { "Cache-Control": "no-store" },
          });
        // Keep the existing Studio controller contract by re-opening the same
        // owner-scoped saved Website project; no second render and no legacy debit.
        const pack = (id: string) => {
          const entry = getCatalogCategory("website")?.packs.find(item => item.id === id);
          return entry && typeof entry.credits === "number" ? { credits: entry.credits, label: entry.label } : undefined;
        };
        const reopened = await handleWebsiteAssistant({
          action: "website_open", productionId: body.productionId,
        }, { id: user.id, email: user.email }, {
          db: supabase, pack,
          balance: async () => 0,
          spend: async () => ({ ok: false, error: "website_legacy_debit_blocked" }),
        });
        return NextResponse.json({
          ...reopened.payload, charged: (outcome.payload as Record<string, unknown>).charged,
        }, { status: reopened.status, headers: { "Cache-Control": "no-store" } });
      }

      const limit = rateLimit({ key: `website-assistant:${user.id}:${clientIpFromRequest(req)}`, limit: 30, windowMs: 15 * 60 * 1000 }); if (!limit.allowed) return rateLimitResponse(limit.resetAt);
      if (JSON.stringify(body).length > 50000) return NextResponse.json({ ok: false, error: "website_request_too_large" }, { status: 413 });
      const safe = rejectSuspiciousText([String(body.prompt ?? ""), JSON.stringify(body.websiteBrief ?? {})]); if (!safe.ok) return NextResponse.json({ ok: false, error: safe.message }, { status: 400 });
      const creditHeaders = new Headers(req.headers);
      const result = await handleWebsiteAssistant({ ...body, category, type }, { id: user.id, email: user.email }, {
        db: supabase,
        pack: (id) => { const pack = getCatalogCategory("website")?.packs.find((pack) => pack.id === id); return pack && typeof pack.credits === "number" ? { credits: pack.credits, label: pack.label } : undefined; },
        balance: async () => { const url = new URL("/api/credits", req.url); url.searchParams.set("user_id", user.id); const response = await creditsGet(new Request(url, { headers: creditHeaders })); const data = await response.json(); if (!response.ok) throw new Error(data.error || "credit_read_failed"); return Number(data.available ?? data.balance ?? 0); },
        spend: async (amount, session) => { const headers = new Headers(creditHeaders); headers.set("Content-Type", "application/json"); const response = await creditsSpend(new Request(new URL("/api/credits/spend", req.url), { method: "POST", headers, body: JSON.stringify({ user_id: user.id, amount, session, type: "website" }) })); const data = await response.json(); return { ok: response.ok && data.ok !== false, balance: Number(data.available ?? data.balance ?? 0), charged: Number(data.spent ?? 0), error: data.error }; }
      });
      return NextResponse.json(result.payload, { status: result.status, headers: { "Cache-Control": "no-store" } });
    }
    const planApproved = body.planApproved === true;
    const planSnapshot = body.planSnapshot && typeof body.planSnapshot === "object" ? body.planSnapshot as Record<string, unknown> : null;

    if (!prompt) {
      return NextResponse.json(
        { ok: false, code: "empty_prompt", message: "Write something first." },
        { status: 400 },
      );
    }

    if (body.render !== true) {
      const limit = rateLimit({ key: `workspace-conversation:${user.id}:${clientIpFromRequest(req)}`, limit: 30, windowMs: 15 * 60 * 1000 });
      if (!limit.allowed) return rateLimitResponse(limit.resetAt);
      if (JSON.stringify(body).length > 50000) return NextResponse.json({ ok: false, error: "conversation_request_too_large" }, { status: 413 });
      const safe = rejectSuspiciousText([prompt, JSON.stringify(body.messages ?? [])]);
      if (!safe.ok) return NextResponse.json({ ok: false, error: safe.message }, { status: 400 });
      try {
        let referenceImage:string|undefined;
        if(body.referenceId!==undefined||body.analyzeReference!==undefined){
          if(body.analyzeReference!==true||typeof body.referenceId!=="string"||!user.email_confirmed_at||req.headers.get("origin")!==new URL(req.url).origin||!getCatalogCategory(category))return NextResponse.json({ok:false,spend:false,code:"reference_confirmation_required"},{status:403});
          try{
            const {loadOwnedAssistantImage}=await import("@/lib/studio-agent/assistant-image-reference");
            referenceImage=await loadOwnedAssistantImage(supabase,user.id,body.referenceId);
          }catch{return NextResponse.json({ok:false,spend:false,code:"reference_image_unavailable"},{status:409});}
        }
        const reply = referenceImage?await converseWorkspacePlan(prompt,category,body.messages,referenceImage):await converseWorkspacePlan(prompt, category, body.messages);
        return NextResponse.json({ ok: true, spend: false, engine: "assistant_plan", category, type, handoff: studioHandoff(category), referenceSent:!!referenceImage, status: "draft", title: "Production brief", reply, body: reply, plan: { stage: "draft", scene, direction: prompt, nextAction: "Review the plan and credit estimate before final production." }, media: null, files: [] });
      } catch {
        const language = resolveReplyLanguage(prompt, body.messages);
        const message = translateWorkspaceText("The assistant reply service is unavailable. Please try again.", language) + " " + translateWorkspaceText("No production has started and no credits have been spent.", language);
        return NextResponse.json({ ok: false, spend: false, code: "assistant_conversation_unavailable", message }, { status: 503 });
      }
    }

    if (category === "website" && extras.reference_url) {
      const referenceUrl = String(extras.reference_url).trim();
      let validReference = false;
      try { const parsed = new URL(referenceUrl); validReference = (parsed.protocol === "http:" || parsed.protocol === "https:") && referenceUrl.length <= 2048; } catch { validReference = false; }
      if (!validReference) return NextResponse.json({ ok: false, spend: false, code: "invalid_reference_url", message: "Website reference URL must be a valid HTTP or HTTPS URL under 2048 characters." }, { status: 400 });
      try {
        const parsed = new URL(referenceUrl);
        const blockedHost = /^(localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[0-1])\.|::1$)/i.test(parsed.hostname);
        if (blockedHost || parsed.username || parsed.password) return NextResponse.json({ ok: false, spend: false, code: "unsafe_reference_url", message: "This reference URL cannot be used." }, { status: 400 });
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        let response: Response;
        try { response = await fetch(referenceUrl, { method: "HEAD", redirect: "manual", signal: controller.signal, headers: { "User-Agent": "Crelavo-Website-Reference-Check/1.0" } }); } finally { clearTimeout(timeout); }
        if (response.status >= 400 && response.status !== 405 && response.status !== 301 && response.status !== 302 && response.status !== 307 && response.status !== 308) return NextResponse.json({ ok: false, spend: false, code: "reference_unreachable", message: "The website reference URL could not be reached." }, { status: 400 });
      } catch { return NextResponse.json({ ok: false, spend: false, code: "reference_unreachable", message: "The website reference URL could not be reached." }, { status: 400 }); }
    }

    if (body.render === true && category === "website") {
      // Reaching Render Final in the workspace is the approval boundary for website output.
      // Do not re-ask for approval here; this endpoint only validates the request identity.
    }

    if (isLocalCopyOnly(prompt) || isCopyLayoutColorOnly(prompt)) {
      if (isLocalCategory(category, type)) {
        const local = await runLocalEngine({ prompt, type, category, scene, action });
        return NextResponse.json({ ...local, spend: false });
      }
      const copy = await runMediaEngine({ prompt, type, category, scene, extras });
      return NextResponse.json({ ...copy, spend: false });
    }

    const quoted = quote(category, [], "revise", prompt);
     const selectedPack = getCatalogCategory(category)?.packs.find((pack) => pack.id === String(body.packId || ""));
     const priced = selectedPack?.credits != null ? { ...quoted, credits: selectedPack.credits, engine: selectedPack.credits > 0, reason: "selected_pack" } : quoted;
    const creditUrl = new URL(req.url);
    creditUrl.pathname = "/api/credits";
    creditUrl.search = "user_id=" + encodeURIComponent(user.id);
    const creditResponse = await creditsGet(new Request(creditUrl.toString(), { headers: req.headers }));
    const creditData = await creditResponse.json().catch(() => ({})) as Record<string, unknown>;
    if (!creditResponse.ok) return NextResponse.json({ ok: false, spend: false, code: "credit_read_failed", message: String(creditData.error || "Credit balance could not be read.") }, { status: creditResponse.status });
    const available = Number(creditData.available ?? creditData.balance ?? creditData.credits ?? 0);
    if (priced.credits > 0 && available < priced.credits) {
      return NextResponse.json({ ok: false, spend: false, code: "insufficient", message: `Not enough credits. Need ${priced.credits}. Balance ${available}.`, balance: available, need: priced.credits }, { status: 402 });
    }

    let result;
    if (category === "video_clipping") {
      const sourceVideoUrl = String(body.sourceVideoUrl || body.source_video_url || (prompt.match(/https:\/\/[^\s<>"]+/i)?.[0] || "")).replace(/[),.;]+$/g, "");
      if (!sourceVideoUrl || !/^https:\/\//i.test(sourceVideoUrl) || !/\.(mp4|mov|webm|m4v)(\?|$)/i.test(sourceVideoUrl)) {
        return NextResponse.json({ ok: false, spend: false, code: "source_video_required", message: "Video clipping requires an uploaded MP4, MOV, WEBM or M4V source video." }, { status: 400 });
      }
      try {
        const clipping = await runVideoClippingPipeline({ productionId: "assistant-" + user.id + "-" + crypto.randomUUID(), title: prompt.slice(0, 100), prompt, requestMetadata: { sourceVideoUrl }, requestedClipCount: Number(body.requestedClipCount || 3), targetDurationSeconds: Number(body.targetDurationSeconds || 18) });
        const render = clipping.renderJob as unknown as Record<string, unknown> | null;
        const finalUrl = typeof render?.outputUrl === "string" && render.outputUrl ? render.outputUrl : clipping.clipUrls[0] || null;
        result = { ok: true, spend: true, engine: "local", category, status: finalUrl ? "ready" : "queued", title: "Video clips ready", body: prompt, media: finalUrl ? { kind: "video", url: finalUrl } : null, taskId: typeof render?.id === "string" ? render.id : undefined, files: [{ name: "clips.json", mime: "application/json", content: JSON.stringify({ sourceVideoUrl: clipping.sourceVideoUrl, clips: clipping.selectedHighlights, subtitleUrl: clipping.subtitleUrl, clipUrls: clipping.clipUrls }, null, 2) }] };
      } catch (error) {
        return NextResponse.json({ ok: false, spend: false, code: "video_clipping_failed", message: error instanceof Error ? error.message : "Video clipping failed." }, { status: 400 });
      }
    } else if (isLocalCategory(category, type)) {
      result = await runLocalEngine({ prompt, type, category, scene, action });
    } else {
      if (!getCategoryEngine(category)) return NextResponse.json({ ok: false, spend: false, code: "unknown_category", message: "Unknown production category." }, { status: 400 });
      if (!engineConfigured(category)) return NextResponse.json({ ok: false, spend: false, code: "engine_not_configured", message: "The selected provider is not configured on this host." }, { status: 503 });
      result = await runMediaEngine({ prompt, type, category, scene, extras, renderFinal: body.render === true });
    }
    if (!result.ok) return NextResponse.json(result, { status: 400 });
    if (result.media?.url && result.status === "ready" && result.engine !== "local") {
      try { result.media.url = await mirrorProviderAsset({ productionId: "assistant-" + user.id, sourceUrl: result.media.url, filenameBase: "media-" + ("taskId" in result && result.taskId ? result.taskId : crypto.randomUUID()), fallbackContentType: result.media.kind === "image" ? "image/jpeg" : result.media.kind === "audio" ? "audio/mpeg" : "video/mp4" }); } catch { /* retain provider URL when storage mirroring is unavailable */ }
    }

    let balance = available;
    let charged = 0;
    const providerTaskId = "taskId" in result ? result.taskId : undefined;
    if (result.spend && priced.credits > 0) {
      const spendHeaders = new Headers(req.headers);
      spendHeaders.set("Content-Type", "application/json");
      const spendResponse = await creditsSpend(new Request(new URL("/api/credits/spend", req.url), {
        method: "POST",
        headers: spendHeaders,
        body: JSON.stringify({ user_id: user.id, amount: priced.credits, session: providerTaskId ?? `assistant-${category}-${scene}-${Date.now()}`, type: category }),
      }));
      const paid = await spendResponse.json().catch(() => ({})) as Record<string, unknown>;
      if (!spendResponse.ok || paid.ok === false) return NextResponse.json({ ok: false, spend: false, code: String(paid.code || "credit_charge_failed"), message: String(paid.error || paid.message || "Credit charge failed."), balance: Number(paid.available ?? paid.balance ?? available), providerTaskId: providerTaskId ?? null }, { status: spendResponse.status || 500 });
      balance = Number(paid.available ?? paid.balance ?? available - priced.credits);
      charged = Number(paid.spent ?? priced.credits);
    }
    const resultStatus = "status" in result && typeof result.status === "string" ? result.status : "ready";
    const deliveryFiles = (result.files ?? []).map((item) => {
      const record = item as { name?: string; path?: string; content?: string; mime?: string };
      const name = record.name || record.path || "output.txt";
      return { name, path: name, content: record.content || "", mime: record.mime || "text/plain" };
    });
    const assistantProduction = await supabase.from("production_requests").insert({
      user_id: user.id,
      production_type: category || "assistant_work",
      package_id: null,
      title: result.title || category || "Assistant production",
      prompt,
      status: resultStatus === "ready" ? "ready" : "in_production",
      generation_status: resultStatus || "queued",
      estimated_credits: priced.credits,
      reserved_credits: 0,
      input_json: { source: "cinema_assistant", type, scene, categoryId: body.categoryId ?? category, packId: body.packId ?? null, features: Array.isArray(body.features) ? body.features : [], extras },
      output_json: { assistant: true, provider: result.engine, taskId: providerTaskId ?? null, media: result.media ?? null, files: result.files ?? [], charged },
       provider_job_id: providerTaskId ?? null,
      preview_url: result.media?.url ?? null,
      delivery_zip_url: null,
      request_metadata: { source: "cinema_assistant", assistant_task_id: providerTaskId ?? null, provider: result.engine, category, scene, charged, balance, planApproved, referenceUrl: category === "website" ? extras.reference_url ?? null : null },
      completed_at: resultStatus === "ready" ? new Date().toISOString() : null,
    }).select("id").single();
    if (assistantProduction.error) return NextResponse.json({ ...result, balance, charged, productionPersisted: false, productionPersistError: assistantProduction.error.message });
    return NextResponse.json({ ...result, status: resultStatus, balance, charged, productionId: assistantProduction.data.id });
  }

  const out = await handleAssistantWork(req, body || {});
  return NextResponse.json(out.payload, { status: out.status });
}
