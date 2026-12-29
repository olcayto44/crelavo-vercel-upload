import { optionalEnv, requireProviderEnv } from "./env";

function baseUrl() {
  return optionalEnv("DATAFORSEO_BASE_URL") || "https://api.dataforseo.com/v3";
}

function authHeader() {
  const login = requireProviderEnv("dataForSeoLogin");
  const password = requireProviderEnv("dataForSeoPassword");
  return `Basic ${Buffer.from(`${login}:${password}`).toString("base64")}`;
}

async function dataForSeoJson<T>(path: string, body: unknown, signal?:AbortSignal) {
  const response = await fetch(`${baseUrl()}${path}`, {
    method: "POST",
    headers: {
      Authorization: authHeader(),
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body: JSON.stringify(body),signal
  });

  if (!response.ok) {
    throw new Error(`DataForSEO request failed: ${response.status} ${await response.text()}`);
  }

  return response.json() as Promise<T>;
}

export async function getSerpLive(input: { keyword: string; locationName?: string; languageCode?: string; device?: "mobile"|"desktop" }) {
  const task = {
    keyword: input.keyword,
    device: input.device??"desktop",
    depth: 10,
    resolve_goto_urls: true,
    location_name: input.locationName || optionalEnv("DATAFORSEO_LOCATION_NAME") || "United States",
    language_code: input.languageCode || optionalEnv("DATAFORSEO_LANGUAGE_CODE") || "en"
  };
  return dataForSeoJson("/serp/google/organic/live/advanced", [task]);
}

export async function getKeywordVolume(input: { keywords: string[]; locationName?: string; languageCode?: string; allLanguages?: boolean }) {
  const task = {
    keywords: input.keywords.slice(0, 700),
    location_name: input.locationName || optionalEnv("DATAFORSEO_LOCATION_NAME") || "United States",
    ...(!input.allLanguages?{language_code:input.languageCode || optionalEnv("DATAFORSEO_LANGUAGE_CODE") || "en"}:{})
  };
  return dataForSeoJson("/keywords_data/google_ads/search_volume/live", [task]);
}

export async function getBusinessListings(input:{coordinate:string;category:string;limit:25|250|1000;signal?:AbortSignal}) {
  return dataForSeoJson("/business_data/business_listings/search/live",[{location_coordinate:input.coordinate,categories:[input.category],limit:input.limit}],input.signal);
}

/** Free catalog check; a Space segment is never sent to the paid search unless listed. */
export async function getBusinessListingCategories(){
 const response=await fetch(baseUrl()+"/business_data/business_listings/categories",{headers:{Authorization:authHeader(),Accept:"application/json"},cache:"no-store",signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("Business category catalog unavailable");
 return response.json() as Promise<unknown>;
}
