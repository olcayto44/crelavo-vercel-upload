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
 const now=Date.now(),cutoff=new Date(now-30*60_000).toISOString(),db=supabaseAdmin();
 type Row={anonymous_id:string;visitor_id:string;user_id:string|null;is_admin:boolean;first_seen_at:string;last_seen_at:string;current_path:string;current_title:string;first_touch_path:string|null;referrer:string|null;utm_source:string|null;utm_medium:string|null;utm_campaign:string|null;utm_term:string|null;utm_content:string|null;source:string|null;country:string|null;device:string};
 const rows:Row[]=[];
 for(let offset=0;;offset+=1000){
  const r=await db.from("visitor_sessions").select("anonymous_id,visitor_id,user_id,is_admin,first_seen_at,last_seen_at,current_path,current_title,first_touch_path,referrer,utm_source,utm_medium,utm_campaign,utm_term,utm_content,source,country,device").not("visitor_id","is",null).gte("last_seen_at",cutoff).order("last_seen_at",{ascending:false}).order("anonymous_id",{ascending:true}).range(offset,offset+999);
  if(r.error)throw Error("Live visitor data unavailable");
  rows.push(...(r.data??[]) as Row[]);
  if((r.data?.length??0)<1000)break;
  if(offset>=99000)throw Error("Live report exceeds safe bound");
 }
 const windowRows=(ms:number)=>{
  const active=rows.filter(r=>Date.parse(r.last_seen_at)>=now-ms);
  const signed=new Set(active.filter(r=>r.user_id||r.is_admin).map(r=>r.visitor_id));
  const admins=new Set<string>(),customers=new Map<string,Row>();
  for(const r of active){
   if(r.is_admin){admins.add(r.user_id||r.visitor_id);continue;}
   if(!r.user_id&&signed.has(r.visitor_id))continue;
   const id=(r.user_id?"member:":"guest:")+(r.user_id||r.visitor_id);
   if(!customers.has(id))customers.set(id,r);
  }
  return {customers,admins};
 };
 const live=windowRows(ACTIVE_WINDOW_MS),five=windowRows(300_000),thirty=windowRows(1_800_000);
 const records:LiveVisitorRecord[]=[...live.customers].map(([key,row])=>({sessionId:key,ip:"persisted",country:normalizeCountry(row.country),path:sanitizeText(row.current_path,"/"),url:sanitizeText(row.current_path,"/"),title:sanitizeText(row.current_title,"Untitled page"),referrer:sanitizeText(row.referrer),userAgent:row.device==="mobile"?"mobile":"desktop",maskedEmail:row.user_id?"Registered member":"",utmSource:sanitizeText(row.utm_source),utmMedium:sanitizeText(row.utm_medium),utmCampaign:sanitizeText(row.utm_campaign),utmTerm:sanitizeText(row.utm_term),utmContent:sanitizeText(row.utm_content),ref:sanitizeText(row.source==="affiliate"?"affiliate":""),firstTouchAt:sanitizeText(row.first_seen_at),firstTouchPath:sanitizeText(row.first_touch_path,"/"),firstSeenAt:Date.parse(row.first_seen_at),lastSeenAt:Date.parse(row.last_seen_at)}));
 const members=[...live.customers.values()].filter(r=>r.user_id).length;
 return {...snapshotFromRecords(records),activeGuests:records.length-members,activeMembers:members,activeAdmins:live.admins.size,active5Minutes:five.customers.size,active30Minutes:thirty.customers.size,available:true};
}
