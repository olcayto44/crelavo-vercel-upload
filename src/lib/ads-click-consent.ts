export const ADS_CONSENT_KEY = "crelavo_ads_consent_v1";
export const ADS_CLICK_KEY = "crelavo_ads_click_v1";
export const ADS_CONSENT_EVENT = "crelavo:ads-consent";
const MAX_AGE = 30 * 24 * 60 * 60 * 1000;
type AdsChoice = "granted" | "denied";
export type AdsClick = { kind: "gclid" | "gbraid" | "wbraid"; id: string; capturedAt: number; expiresAt: number };
const validId = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{1,512}$/.test(value);
export function readAdsChoice(now = Date.now()): AdsChoice | null {
  try {
    const raw = JSON.parse(localStorage.getItem(ADS_CONSENT_KEY) || "null");
    if ((raw?.choice === "granted" || raw?.choice === "denied") && Number.isFinite(raw.expiresAt) && raw.expiresAt > now && raw.expiresAt <= now + MAX_AGE) return raw.choice;
  } catch {}
  return null;
}
export function readClickFromQuery(query: string, now = Date.now()): AdsClick | null {
  const p = new URLSearchParams(query);
  const kinds = (["gclid", "gbraid", "wbraid"] as const).filter(k => p.has(k));
  if (kinds.length !== 1 || p.getAll(kinds[0]).length !== 1) return null;
  const id = p.get(kinds[0]);
  return validId(id) ? {kind:kinds[0],id,capturedAt:now,expiresAt:now+MAX_AGE} : null;
}
export function captureConsentedClick(query: string, now = Date.now()) {
  if (readAdsChoice(now) !== "granted") return;
  const click = readClickFromQuery(query,now);
  if (!click) return;
  try { localStorage.setItem(ADS_CLICK_KEY,JSON.stringify(click)); } catch {}
}
export function readConsentedClick(now = Date.now()): AdsClick | null {
  if (readAdsChoice(now) !== "granted") return null;
  try {
    const x = JSON.parse(localStorage.getItem(ADS_CLICK_KEY) || "null");
    if (x && ["gclid","gbraid","wbraid"].includes(x.kind) && validId(x.id) && Number.isFinite(x.capturedAt) && x.capturedAt <= now && x.expiresAt === x.capturedAt + MAX_AGE && x.expiresAt > now) return x;
  } catch {}
  return null;
}
export function setAdsChoice(choice: AdsChoice, now = Date.now()) {
  try {
    localStorage.setItem(ADS_CONSENT_KEY, JSON.stringify({choice,expiresAt:now+MAX_AGE}));
    if (choice === "denied") localStorage.removeItem(ADS_CLICK_KEY);
  } catch {}
  if (choice === "granted") captureConsentedClick(window.location.search,now);
  window.dispatchEvent(new Event(ADS_CONSENT_EVENT));
}
