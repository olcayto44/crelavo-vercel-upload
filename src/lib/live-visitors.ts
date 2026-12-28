import { supabaseAdmin } from "@/lib/supabase";

export type LiveVisitorRecord = {
  sessionId: string;
  ip: string;
  country: string;
  path: string;
  url: string;
  title: string;
  referrer: string;
  userAgent: string;
  maskedEmail?: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmTerm: string;
  utmContent: string;
  ref: string;
  firstTouchAt: string;
  firstTouchPath: string;
  firstSeenAt: number;
  lastSeenAt: number;
};

export type LiveVisitorPageSummary = {
  path: string;
  url: string;
  visitors: number;
  countries: string[];
  ips: string[];
  latestSeenAt: string;
  sessions: Array<{
    sessionId: string;
    ip: string;
    country: string;
    title: string;
    referrer: string;
    userAgent: string;
    utmSource: string;
    utmMedium: string;
    utmCampaign: string;
    utmTerm: string;
    utmContent: string;
    ref: string;
    firstTouchAt: string;
    firstTouchPath: string;
    lastSeenAt: string;
  }>;
};

const ACTIVE_WINDOW_MS = 60_000;
const MAX_RECORDS = 1_000;
const globalStore = globalThis as typeof globalThis & {
  __cliporaLiveVisitors?: Map<string, LiveVisitorRecord>;
};

const liveVisitors = globalStore.__cliporaLiveVisitors ?? new Map<string, LiveVisitorRecord>();
globalStore.__cliporaLiveVisitors = liveVisitors;

function nowIso(value: number) {
  return new Date(value).toISOString();
}

function sanitizeText(value: unknown, fallback = "") {
  return String(value ?? fallback).replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 500);
}

function normalizeCountry(value: unknown) {
  const raw = sanitizeText(value).trim();
  return raw || "Unknown";
}

function cleanup(now = Date.now()) {
  for (const [sessionId, record] of liveVisitors.entries()) {
    if (now - record.lastSeenAt > ACTIVE_WINDOW_MS) {
      liveVisitors.delete(sessionId);
    }
  }

  if (liveVisitors.size <= MAX_RECORDS) return;
  const sorted = [...liveVisitors.entries()].sort((a, b) => a[1].lastSeenAt - b[1].lastSeenAt);
  for (const [sessionId] of sorted.slice(0, liveVisitors.size - MAX_RECORDS)) {
    liveVisitors.delete(sessionId);
  }
}

export function recordLiveVisitor(input: {
  sessionId: string;
  ip: string;
  country?: string;
  path: string;
  url?: string;
  title?: string;
  referrer?: string;
    userAgent?: string;
    maskedEmail?: string;
    utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
  ref?: string;
  firstTouchAt?: string;
  firstTouchPath?: string;
}) {
  const now = Date.now();
  cleanup(now);

  const sessionId = sanitizeText(input.sessionId).trim();
  if (!sessionId) return getLiveVisitorSnapshot();

  const existing = liveVisitors.get(sessionId);
  liveVisitors.set(sessionId, {
    sessionId,
    ip: sanitizeText(input.ip, "unknown") || "unknown",
    country: normalizeCountry(input.country),
    path: sanitizeText(input.path, "/") || "/",
    url: sanitizeText(input.url, input.path) || sanitizeText(input.path, "/"),
    title: sanitizeText(input.title, "Untitled page") || "Untitled page",
    referrer: sanitizeText(input.referrer),
    userAgent: sanitizeText(input.userAgent),
    maskedEmail: sanitizeText(input.maskedEmail, existing?.maskedEmail),
    utmSource: sanitizeText(input.utmSource, existing?.utmSource),
    utmMedium: sanitizeText(input.utmMedium, existing?.utmMedium),
    utmCampaign: sanitizeText(input.utmCampaign, existing?.utmCampaign),
    utmTerm: sanitizeText(input.utmTerm, existing?.utmTerm),
    utmContent: sanitizeText(input.utmContent, existing?.utmContent),
    ref: sanitizeText(input.ref, existing?.ref),
    firstTouchAt: sanitizeText(input.firstTouchAt, existing?.firstTouchAt) || nowIso(existing?.firstSeenAt ?? now),
    firstTouchPath: sanitizeText(input.firstTouchPath, existing?.firstTouchPath || input.path) || "/",
    firstSeenAt: existing?.firstSeenAt ?? now,
    lastSeenAt: now
  });

  return getLiveVisitorSnapshot();
}

function snapshotFromRecords(records: LiveVisitorRecord[]) {
  const active = records.sort((a, b) => b.lastSeenAt - a.lastSeenAt);
  const grouped = new Map<string, LiveVisitorRecord[]>();

  for (const record of active) {
    const key = record.path || "/";
    const current = grouped.get(key) ?? [];
    current.push(record);
    grouped.set(key, current);
  }

  const pages: LiveVisitorPageSummary[] = [...grouped.entries()]
    .map(([path, records]) => {
      const sortedRecords = records.sort((a, b) => b.lastSeenAt - a.lastSeenAt);
      const latest = sortedRecords[0];
      return {
        path,
        url: latest?.url || path,
        visitors: sortedRecords.length,
        countries: [...new Set(sortedRecords.map((record) => record.country).filter(Boolean))],
        ips: [...new Set(sortedRecords.map((record) => record.ip).filter(Boolean))],
        latestSeenAt: nowIso(latest?.lastSeenAt ?? Date.now()),
        sessions: sortedRecords.map((record) => ({
          sessionId: record.sessionId,
          ip: record.ip,
          country: record.country,
          title: record.title,
          referrer: record.referrer,
          userAgent: record.userAgent,
          maskedEmail: record.maskedEmail,
          utmSource: record.utmSource,
          utmMedium: record.utmMedium,
          utmCampaign: record.utmCampaign,
          utmTerm: record.utmTerm,
          utmContent: record.utmContent,
          ref: record.ref,
          firstTouchAt: record.firstTouchAt,
          firstTouchPath: record.firstTouchPath,
          lastSeenAt: nowIso(record.lastSeenAt)
        }))
      };
    })
    .sort((a, b) => b.visitors - a.visitors || b.latestSeenAt.localeCompare(a.latestSeenAt));

  return {
    activeVisitors: active.length,
    activeWindowSeconds: Math.round(ACTIVE_WINDOW_MS / 1000),
    updatedAt: nowIso(Date.now()),
    pages
  };
}

export function getLiveVisitorSnapshot() {
  cleanup();
  return snapshotFromRecords([...liveVisitors.values()]);
}

export async function getPersistedLiveVisitorSnapshot() {
  const cutoff = new Date(Date.now() - ACTIVE_WINDOW_MS).toISOString();
  const supabase = supabaseAdmin();
  const [{ data, error }, { data: presenceRows, error: presenceError }] = await Promise.all([
    supabase.from("visitor_sessions")
      .select("anonymous_id, first_seen_at, last_seen_at, current_path, current_title, first_touch_path, landing_path, referrer, utm_source, utm_medium, utm_campaign, utm_term, utm_content, source, country")
      .gte("last_seen_at", cutoff)
      .order("last_seen_at", { ascending: false })
      .limit(MAX_RECORDS),
    supabase.from("presence")
      .select("id,guest_id,user_id,ip,country,path,seen_at,device")
      .gte("seen_at", cutoff)
      .order("seen_at", { ascending: false })
      .limit(MAX_RECORDS)
  ]);

  if (error || presenceError) return {...getLiveVisitorSnapshot(), verified:false as const};

  const records: LiveVisitorRecord[] = (data ?? []).map((row) => ({
    sessionId: sanitizeText(row.anonymous_id),
    ip: "persisted",
    country: normalizeCountry(row.country),
    path: sanitizeText(row.current_path, "/") || "/",
    url: sanitizeText(row.current_path, "/") || "/",
    title: sanitizeText(row.current_title, "Untitled page") || "Untitled page",
    referrer: sanitizeText(row.referrer),
    userAgent: "",
    utmSource: sanitizeText(row.utm_source),
    utmMedium: sanitizeText(row.utm_medium),
    utmCampaign: sanitizeText(row.utm_campaign),
    utmTerm: sanitizeText(row.utm_term),
    utmContent: sanitizeText(row.utm_content),
    ref: sanitizeText(row.source === "direct" ? "" : row.source),
    firstTouchAt: sanitizeText(row.first_seen_at),
    firstTouchPath: sanitizeText(row.first_touch_path || row.landing_path || row.current_path, "/") || "/",
    firstSeenAt: new Date(row.first_seen_at).getTime(),
    lastSeenAt: new Date(row.last_seen_at).getTime()
  }));

  const presenceRecords: LiveVisitorRecord[] = (presenceRows ?? []).map((row) => ({
    sessionId: sanitizeText(row.guest_id || row.user_id || row.ip || row.id),
    ip: sanitizeText(row.ip, "unknown") || "unknown",
    country: normalizeCountry(row.country),
    path: sanitizeText(row.path, "/") || "/",
    url: sanitizeText(row.path, "/") || "/",
    title: "Live visitor",
    referrer: "",
    userAgent: "",
    utmSource: "",
    utmMedium: "",
    utmCampaign: "",
    utmTerm: "",
    utmContent: "",
    ref: "",
    firstTouchAt: sanitizeText(row.seen_at),
    firstTouchPath: sanitizeText(row.path, "/") || "/",
    firstSeenAt: new Date(row.seen_at).getTime(),
    lastSeenAt: new Date(row.seen_at).getTime()
  }));
  const combined = new Map<string, LiveVisitorRecord>();
  for (const record of [...records, ...presenceRecords]) {
    if (!record.sessionId || !Number.isFinite(record.lastSeenAt)) continue;
    const existing = combined.get(record.sessionId);
    if (!existing || record.lastSeenAt > existing.lastSeenAt) combined.set(record.sessionId, record);
  }
  return {...snapshotFromRecords([...combined.values()]), verified:true as const};
}
