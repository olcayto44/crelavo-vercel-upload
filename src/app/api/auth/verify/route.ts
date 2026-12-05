import { NextResponse } from "next/server";
import { AFTER_SIGNIN_PATH } from "@/lib/crelavo/authConfig";
import { postAuthPath } from "@/lib/crelavo/redirects";
import { consumeMagicToken, createUser, hashToken } from "@/lib/crelavo/userStore";
import { setSessionUser } from "@/lib/crelavo/sessionCookie";
import { clientIpFromRequest } from "@/lib/security";
import { resolveCountry } from "@/lib/ip-geolocation";

async function supabaseBridge(email: string, destination: string) {
  try {
    const { supabaseAdmin } = await import("@/lib/supabase");
    const { data } = await supabaseAdmin().auth.admin.generateLink({ type: "magiclink", email, options: { redirectTo: destination } });
    return data.properties?.action_link || destination;
  } catch { return destination; }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token") || "";
  const intent = url.searchParams.get("intent") || "login";
  const next = postAuthPath({ isNew: intent === "register", returnTo: url.searchParams.get("next") });
  if (!token) return NextResponse.redirect(new URL("/join?error=missing_token", url.origin));
  const consumed = await consumeMagicToken(hashToken(token));
  if (!consumed) return NextResponse.redirect(new URL("/join?error=expired", url.origin));
  const { user, created } = await createUser({ email: consumed.email, provider: "email" });
  const ip = clientIpFromRequest(req);
  const country = await resolveCountry(ip, req.headers.get("x-vercel-ip-country") || req.headers.get("x-vercel-ip-country-code") || req.headers.get("cf-ipcountry"));
  try {
    const { supabaseAdmin } = await import("@/lib/supabase");
        await supabaseAdmin().from("profiles").upsert({ id: user.id, email: user.email, full_name: user.name ?? null, role: "user" }, { onConflict: "id", ignoreDuplicates:true });
    await supabaseAdmin().from("presence").insert({ user_id: user.id, guest_id: null, path: next, ip, country, device: /mobile|android|iphone|ipad/i.test(req.headers.get("user-agent") || "") ? "mobile" : "desktop", seen_at: new Date().toISOString() });
    await supabaseAdmin().from("user_ips").insert({ user_id: user.id, ip, user_agent: req.headers.get("user-agent") || null, seen_at: new Date().toISOString() });
  } catch {}
  await setSessionUser(user);
  const dest = new URL(next.startsWith("/") ? next : AFTER_SIGNIN_PATH, url.origin);
  if (created || intent === "register") dest.searchParams.set("signup", "1");
  dest.searchParams.set("method", "email");
  return NextResponse.redirect(await supabaseBridge(consumed.email, dest.toString()));
}
