"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase";

const SESSION_KEY = "crelavo_presence_guest";
let volatileVisitorId = "";
const ATTRIBUTION_KEY = "clipora_attribution";
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "ref", "fbclid", "gclid", "gbraid", "wbraid"] as const;

type AttributionPayload = {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmTerm: string;
  utmContent: string;
  ref: string;
  fbclid: string;
  gclid: string;
  gbraid: string;
  wbraid: string;
  landingUrl: string;
  firstTouchAt: string;
  firstTouchPath: string;
};

function getSessionId() {
  if (typeof window === "undefined") return "";
  try {
    const existing = window.localStorage.getItem(SESSION_KEY);
    if (existing && /^[a-zA-Z0-9_-]{16,160}$/.test(existing)) return existing;
    const next = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    window.localStorage.setItem(SESSION_KEY, next);
    return next;
  } catch {
    return volatileVisitorId ||= (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
  }
}

function readStoredAttribution(): AttributionPayload | null {
  try {
    const raw = window.localStorage.getItem(ATTRIBUTION_KEY);
    return raw ? JSON.parse(raw) as AttributionPayload : null;
  } catch {
    return null;
  }
}

function captureAttribution(searchParams: URLSearchParams | null, path: string): AttributionPayload {
  const previous = readStoredAttribution();
  const stored = previous && Date.now()-Date.parse(previous.firstTouchAt)<30*60*1000 ? previous : null;
  const hasCampaignParams = UTM_KEYS.some((key) => searchParams?.get(key));
  if (stored && !hasCampaignParams && Date.now()-Date.parse(stored.firstTouchAt)<30*60*1000) return stored;

  const next: AttributionPayload = {
    utmSource: searchParams?.get("utm_source") || stored?.utmSource || "",
    utmMedium: searchParams?.get("utm_medium") || stored?.utmMedium || "",
    utmCampaign: searchParams?.get("utm_campaign") || stored?.utmCampaign || "",
    utmTerm: searchParams?.get("utm_term") || stored?.utmTerm || "",
    utmContent: searchParams?.get("utm_content") || stored?.utmContent || "",
    ref: searchParams?.get("ref") || stored?.ref || "",
    fbclid: searchParams?.get("fbclid") || stored?.fbclid || "",
    gclid: searchParams?.get("gclid") || stored?.gclid || "",
    gbraid: searchParams?.get("gbraid") || stored?.gbraid || "",
    wbraid: searchParams?.get("wbraid") || stored?.wbraid || "",
    landingUrl: stored?.landingUrl || (typeof window !== "undefined" ? window.location.href : path),
    firstTouchAt: stored?.firstTouchAt || new Date().toISOString(),
    firstTouchPath: stored?.firstTouchPath || path
  };

  if (hasCampaignParams || !stored) {
    try {
      window.localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(next));
    } catch {
      // Some mobile privacy modes block storage; heartbeat should still continue.
    }
  }

  return next;
}

export function LiveVisitorTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    let cancelled = false;
    let sending = false;
    const sessionId = getSessionId();

    async function sendHeartbeat() {
      if (cancelled || sending || document.visibilityState === "hidden" || navigator.doNotTrack === "1" || (navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl === true) return;
      sending = true;
      try {
      const path = (pathname || "/").split("?")[0].slice(0, 500) || "/";
      const attribution = captureAttribution(searchParams, path);
      let accessToken = "";
      try {
        const session = await Promise.race([supabaseBrowser().auth.getSession(),new Promise<null>(resolve=>window.setTimeout(()=>resolve(null),1800))]);
        const sessionData = session?.data;
        accessToken = sessionData?.session?.access_token || "";
      } catch {
        // Anonymous visitors must still be tracked when auth storage is unavailable.
      }
      if(cancelled)return;
      await fetch("/api/analytics/heartbeat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
        },
        body: JSON.stringify({
          visitorId: sessionId,
          path,
          title: document.title.slice(0, 200),
          referrer: document.referrer.slice(0, 500),
          ...attribution,
          landingUrl: attribution.landingUrl.split("?")[0].slice(0, 500)
        }),
        keepalive: true,
        credentials:"same-origin"
      }).catch(() => undefined);
      } finally { sending=false; }
    }

    sendHeartbeat();
    const timer = window.setInterval(sendHeartbeat, 20_000);
    const onVisibilityChange = () => sendHeartbeat();
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pageshow", onVisibilityChange);
    window.addEventListener("online", onVisibilityChange);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pageshow", onVisibilityChange);
      window.removeEventListener("online", onVisibilityChange);
    };
  }, [pathname, searchParams]);

  return null;
}
