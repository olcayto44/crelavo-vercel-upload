import { clientIpFromRequest, noStoreJson, rateLimit, rateLimitResponse } from "@/lib/security";
import { recordLiveVisitor } from "@/lib/live-visitors";
import { bearerTokenFromRequest, supabaseAdmin } from "@/lib/supabase";
import { getSessionUser } from "@/lib/crelavo/sessionCookie";
import { resolveCountry } from "@/lib/ip-geolocation";

function safe(value: unknown, max: number, fallback = "") {
  return String(value ?? fallback).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
}

function safePath(value: unknown) {
  let path = safe(value, 500, "/");
  // Legacy clients submitted full URLs; keep only the same-site pathname.
  if (/^\/?https?:\/\//i.test(path)) {
    try {
      const url = new URL(path.replace(/^\/(?=https?:\/\/)/i,""));
      if (!["crelavo.com","www.crelavo.com"].includes(url.hostname)) return "/";
      path = url.pathname;
    } catch { return "/"; }
  }
  path = path.split("?")[0].split("#")[0];
  if (path.startsWith("//") || path.includes("\\")) return "/";
  return path.startsWith("/") ? path : `/${path}`;
}

function maskEmail(email: string) {
  const [local, domain] = email.toLowerCase().split("@");
  return local && domain ? `${local.slice(0, 1)}***@${domain.slice(0, 120)}` : "";
}

async function authenticatedUser(request: Request) {
  const token = bearerTokenFromRequest(request);
  if (!token) return null;
  const result = await supabaseAdmin().auth.getUser(token).catch(() => ({ data: { user: null } }));
  return result.data.user;
}

export async function POST(request: Request) {
  const ip = clientIpFromRequest(request);
  const limited = rateLimit({ key: `analytics-heartbeat:${ip}`, limit: 180, windowMs: 60_000 });
  if (!limited.allowed) return rateLimitResponse(limited.resetAt);

  const body = await request.json().catch(() => ({}));
  const sessionId = safe(body.sessionId, 160);
  if (!sessionId) return noStoreJson({ error: "Session id is required." }, { status: 400 });

  const path = safePath(body.path);
  if (path === "/admin" || path.startsWith("/admin/")) return noStoreJson({ok:true,ignored:"admin_path"});
  const title = safe(body.title, 200);
  const referrer = safe(body.referrer, 500).split("?")[0].split("#")[0];
  const country = await resolveCountry(ip, request.headers.get("cf-ipcountry") || request.headers.get("x-vercel-ip-country") || request.headers.get("x-vercel-ip-country-code"));
  const attribution = {
    utmSource: safe(body.utmSource, 120),
    utmMedium: safe(body.utmMedium, 120),
    utmCampaign: safe(body.utmCampaign, 180),
    utmTerm: safe(body.utmTerm, 180),
    utmContent: safe(body.utmContent, 180),
    ref: safe(body.ref, 120),
    firstTouchPath: safePath(body.firstTouchPath || path),
    landingPath: safePath(body.landingUrl || body.firstTouchPath || path)
  };
  let persistence = "available";
  let user: { id: string; email?: string | null } | null = null;

  try {
    user = await authenticatedUser(request) || await getSessionUser();
    const now = new Date().toISOString();
    const supabase = supabaseAdmin();
    if (user?.id && user.email) await supabase.from("profiles").upsert({ id: user.id, email: user.email, full_name: null, role: "user" }, { onConflict: "id", ignoreDuplicates: true });
    const { data: existing } = await supabase.from("visitor_sessions").select("first_seen_at").eq("anonymous_id", sessionId).maybeSingle();
    const {error:sessionWriteError} = await supabase.from("visitor_sessions").upsert({
      anonymous_id: sessionId,
      user_id: user?.id ?? null,
      first_seen_at: existing?.first_seen_at ?? now,
      last_seen_at: now,
      current_path: path,
      current_title: title,
      first_touch_path: attribution.firstTouchPath,
      landing_path: attribution.landingPath,
      referrer,
      utm_source: attribution.utmSource,
      utm_medium: attribution.utmMedium,
      utm_campaign: attribution.utmCampaign,
      utm_term: attribution.utmTerm,
      utm_content: attribution.utmContent,
      source: attribution.utmSource || attribution.ref || "direct",
      country,
      updated_at: now
    }, { onConflict: "anonymous_id" });
    if (sessionWriteError) throw sessionWriteError;
    const {error:eventWriteError} = await supabase.from("analytics_events").insert({ anonymous_id: sessionId, session_id: sessionId, user_id: user?.id ?? null, event_name: "heartbeat", path, occurred_at: now, metadata: { title, source: attribution.utmSource || attribution.ref || "direct" } });
    if (eventWriteError) throw eventWriteError;
  } catch {
    persistence = "unavailable";
  }

  const snapshot = recordLiveVisitor({ sessionId, ip, country, path, url: path, title, referrer, userAgent: request.headers.get("user-agent") ?? "", maskedEmail: user?.email ? maskEmail(user.email) : "", ...attribution, firstTouchAt: safe(body.firstTouchAt, 80) });
  return noStoreJson({ ok: true, activeVisitors: snapshot.activeVisitors, persistence });
}
