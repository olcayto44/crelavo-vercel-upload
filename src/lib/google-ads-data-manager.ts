import { createSign } from "node:crypto";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const INGEST_URL = "https://datamanager.googleapis.com/v1/events:ingest";
const SCOPE = "https://www.googleapis.com/auth/datamanager";

export type VerifiedAdsPurchase = {
  transactionId: string;
  eventTimestamp: string;
  valueUsd: number;
  adUserDataConsent: boolean;
  adPersonalizationConsent: boolean;
  gclid?: string;
  gbraid?: string;
  wbraid?: string;
};

export function buildGoogleAdsPurchaseRequest(
  purchase: VerifiedAdsPurchase,
  customerId: string,
  conversionActionId: string,
  validateOnly = true,
) {
  if (!/^\d{10}$/.test(customerId) || !/^\d+$/.test(conversionActionId)) {
    throw new Error("invalid_destination");
  }
  if (!/^pay_[a-zA-Z0-9_-]{1,120}$/.test(purchase.transactionId)
    || !Number.isFinite(purchase.valueUsd) || purchase.valueUsd <= 0) {
    throw new Error("invalid_verified_purchase");
  }
  const timestamp = Date.parse(purchase.eventTimestamp);
  if (!Number.isFinite(timestamp) || timestamp > Date.now()) throw new Error("invalid_purchase_time");
  if (purchase.adUserDataConsent !== true) throw new Error("missing_ad_user_data_consent");
  const identifiers = (["gclid", "gbraid", "wbraid"] as const)
    .filter((key) => typeof purchase[key] === "string" && /^[A-Za-z0-9_-]{1,512}$/.test(purchase[key]!));
  if (identifiers.length !== 1) throw new Error("exactly_one_ad_identifier_required");
  const key = identifiers[0];
  return {
    destinations: [{
      operatingAccount: { accountType: "GOOGLE_ADS", accountId: customerId },
      loginAccount: { accountType: "GOOGLE_ADS", accountId: customerId },
      productDestinationId: conversionActionId,
    }],
    events: [{
      transactionId: purchase.transactionId,
      eventTimestamp: new Date(timestamp).toISOString(),
      eventSource: "WEB",
      conversionValue: purchase.valueUsd,
      currency: "USD",
      adIdentifiers: { [key]: purchase[key] },
      consent: {
        adUserData: "CONSENT_GRANTED",
        adPersonalization: purchase.adPersonalizationConsent === true ? "CONSENT_GRANTED" : "CONSENT_DENIED",
      },
    }],
    validateOnly,
  };
}

type ServiceAccount = { client_email: string; private_key: string; type: string };
function parseServiceAccount(raw: string): ServiceAccount {
  const account = JSON.parse(raw) as ServiceAccount;
  if (account.type !== "service_account" || typeof account.client_email !== "string"
    || !account.client_email.endsWith(".gserviceaccount.com")
    || typeof account.private_key !== "string") throw new Error("invalid_service_account");
  return account;
}

function base64url(value: unknown) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

async function requestAccessToken(raw: string, fetcher: typeof fetch) {
  const account = parseServiceAccount(raw);
  const iat = Math.floor(Date.now() / 1000);
  const header = base64url({ alg: "RS256", typ: "JWT" });
  const claims = base64url({ iss: account.client_email, scope: SCOPE, aud: TOKEN_URL, iat, exp: iat + 3600 });
  const data = header + "." + claims;
  const signature = createSign("RSA-SHA256").update(data).end().sign(account.private_key).toString("base64url");
  const response = await fetcher(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: data + "." + signature,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("google_oauth_http_" + response.status);
  const result = await response.json() as { access_token?: string };
  if (!result.access_token) throw new Error("google_oauth_missing_token");
  return result.access_token;
}

// Keep only structured, non-sensitive diagnostic codes, never raw messages,
 // credentials, request payloads or arbitrary metadata.
export async function googleAdsDiagnosticCode(response: Response) {
  const prefix = "google_datamanager_http_" + response.status;
  const safeCode = (value: unknown) => typeof value === "string" && /^[A-Z][A-Z0-9_]{0,79}$/.test(value) ? value : "";
  try {
    const body = await response.json() as { error?: { status?: unknown; details?: unknown[] } };
    const error = body.error;
    const details = Array.isArray(error?.details) ? error.details : [];
    const info = details.find((value): value is Record<string, unknown> =>
      !!value && typeof value === "object" && (value as Record<string, unknown>)["@type"] === "type.googleapis.com/google.rpc.ErrorInfo");
    const metadata = info?.metadata && typeof info.metadata === "object" ? info.metadata as Record<string, unknown> : {};
    const consumer = typeof metadata.consumer === "string" && /^projects\/[0-9]{1,20}$/.test(metadata.consumer) ? metadata.consumer.replace("projects/", "PROJECT_") : "";
    return [prefix, safeCode(error?.status), safeCode(info?.reason), consumer].filter(Boolean).join(":");
  } catch {
    return prefix;
  }
}

// Validation-only adapter: cannot ingest a real conversion until separately
// reviewed and explicitly enabled after the conversion action and consent
// provenance have been verified. Do not expose this function as a public route.
export async function validateGoogleAdsPurchase(
  purchase: VerifiedAdsPurchase,
  config: { serviceAccountJson: string; customerId: string; conversionActionId: string },
  fetcher: typeof fetch = fetch,
) {
  const request = buildGoogleAdsPurchaseRequest(purchase, config.customerId, config.conversionActionId, true);
  const token = await requestAccessToken(config.serviceAccountJson, fetcher);
  const response = await fetcher(INGEST_URL, {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(await googleAdsDiagnosticCode(response));
  const result = await response.json() as { requestId?: string; fieldWarnings?: unknown[] };
  return { validated: true, requestId: result.requestId ?? null, warningCount: result.fieldWarnings?.length ?? 0 };
}
