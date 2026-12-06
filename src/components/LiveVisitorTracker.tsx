"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase";

const SESSION_KEY = "clipora_live_session_id";
const ATTRIBUTION_KEY = "crelavo_session_attribution_v2";
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "ref"] as const;

type AttributionPayload = {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmTerm: string;
  utmContent: string;
  ref: string;
  landingUrl: string;
  firstTouchAt: string;
  firstTouchPath: string;
};

function getSessionId() {
  if (typeof window === "undefined") return "";
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const next = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    window.sessionStorage.setItem(SESSION_KEY, next);
    return next;
  } catch {
    return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
}

function readStoredAttribution(): AttributionPayload | null {
  try {
    const raw = window.sessionStorage.getItem(ATTRIBUTION_KEY);
    return raw ? JSON.parse(raw) as AttributionPayload : null;
  } catch {
    return null;
  }
}

function captureAttribution(searchParams: URLSearchParams | null, path: string): AttributionPayload {
  const stored = readStoredAttribution();
  const hasCampaignParams = UTM_KEYS.some((key) => searchParams?.get(key));
  if (stored && !hasCampaignParams) return stored;

  const next: AttributionPayload = {
    utmSource: searchParams?.get("utm_source") || (hasCampaignParams ? "" : stored?.utmSource) || "",
    utmMedium: searchParams?.get("utm_medium") || (hasCampaignParams ? "" : stored?.utmMedium) || "",
    utmCampaign: searchParams?.get("utm_campaign") || (hasCampaignParams ? "" : stored?.utmCampaign) || "",
    utmTerm: searchParams?.get("utm_term") || (hasCampaignParams ? "" : stored?.utmTerm) || "",
    utmContent: searchParams?.get("utm_content") || (hasCampaignParams ? "" : stored?.utmContent) || "",
    ref: searchParams?.get("ref") || (hasCampaignParams ? "" : stored?.ref) || "",
    landingUrl: hasCampaignParams ? path : stored?.landingUrl || path,
    firstTouchAt: hasCampaignParams ? new Date().toISOString() : stored?.firstTouchAt || new Date().toISOString(),
    firstTouchPath: hasCampaignParams ? path : stored?.firstTouchPath || path
  };

  if (hasCampaignParams || !stored) {
    try {
      window.sessionStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(next));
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
    if (pathname?.startsWith("/admin")) return;
    try { window.localStorage.removeItem("clipora_attribution"); } catch {}
    let cancelled = false;
    const sessionId = getSessionId();

    async function sendHeartbeat() {
      if (cancelled || document.visibilityState === "hidden") return;
      const path = (pathname || "/").split("?")[0].slice(0, 500) || "/";
      const attribution = captureAttribution(searchParams, path);
      let accessToken = "";
      try {
        const { data: sessionData } = await supabaseBrowser().auth.getSession();
        accessToken = sessionData.session?.access_token || "";
      } catch {
        // Anonymous visitors must still be tracked when auth storage is unavailable.
      }
      await fetch("/api/analytics/heartbeat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
        },
        body: JSON.stringify({
          sessionId,
          path,
          title: document.title.slice(0, 200),
          referrer: document.referrer.split("?")[0].split("#")[0].slice(0, 500),
          ...attribution,
          landingUrl: attribution.landingUrl.split("?")[0].slice(0, 500)
        }),
        keepalive: true
      }).catch(() => undefined);
    }

    sendHeartbeat();
    const timer = window.setInterval(sendHeartbeat, 20_000);
    const onVisibilityChange = () => sendHeartbeat();
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [pathname, searchParams]);

  return null;
}
