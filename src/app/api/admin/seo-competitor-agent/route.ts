import { requireAdminPermission } from "@/lib/admin-guard";
import {rateLimit,rateLimitResponse} from "@/lib/security";
import {seoMarkets} from "@/lib/seo-market-research";
import { buildSeoCompetitorReport, normalizeDomains } from "@/lib/seo-competitor-agent";
import { getKeywordVolume, getSerpLive } from "@/lib/providers/dataforseo";

function clean(value: unknown) {
  return String(value ?? "").trim();
}

function listFrom(value: unknown) {
  if (Array.isArray(value)) return value.map(clean).filter(Boolean);
  return clean(value).split(/[\n,]+/).map((item) => item.trim()).filter(Boolean);
}

function parseKeywordVolumes(result: unknown) {
  const map: Record<string, number | null> = {};
  const record = result && typeof result === "object" ? result as Record<string, unknown> : {};
  const tasks = Array.isArray(record.tasks) ? record.tasks : [];
  for (const task of tasks) {
    const taskRecord = task && typeof task === "object" ? task as Record<string, unknown> : {};
    const results = Array.isArray(taskRecord.result) ? taskRecord.result : [];
    for (const item of results) {
      const itemRecord = item && typeof item === "object" ? item as Record<string, unknown> : {};
      const keyword = clean(itemRecord.keyword).toLowerCase();
      const searchVolume = typeof itemRecord.search_volume === "number" ? itemRecord.search_volume : null;
      if (keyword) map[keyword] = searchVolume;
    }
  }
  return map;
}

export const runtime="nodejs",dynamic="force-dynamic",maxDuration=300;
export async function POST(request: Request) {
  if(process.env.VERCEL_ENV!=="production"||new URL(request.url).origin!=="https://www.crelavo.com"||request.headers.get("origin")!=="https://www.crelavo.com")return Response.json({error:"Production owner session required."},{status:403});
  const access=await requireAdminPermission(request,"owner");if(!access.ok)return access.response;if(access.context.source!=="env-session")return Response.json({error:"Owner browser session required."},{status:403});
  const limit=rateLimit({key:"seo-competitor:"+access.context.email,limit:2,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
  let body: Record<string, unknown> = {};
  try {
    const reader=request.body?.getReader();if(!reader)return Response.json({error:"Missing request."},{status:400});let size=0;const parts:Uint8Array[]=[];try{for(;;){const x=await reader.read();if(x.done)break;size+=x.value.length;if(size>8192){await reader.cancel();return Response.json({error:"Request too large."},{status:413})}parts.push(x.value)}}finally{reader.releaseLock()}body=JSON.parse(Buffer.concat(parts).toString("utf8"));
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if(!body||typeof body!=="object"||Array.isArray(body)||body.confirmProviderCost!==true)return Response.json({error:"Explicit provider cost confirmation required."},{status:400});

  const device=body.device??"desktop";if(device!=="desktop"&&device!=="mobile"&&device!=="both")return Response.json({error:"Unsupported device."},{status:400});
  const ownDomain = clean(body.own_domain ?? body.ownDomain) || "crelavo.com";
  const competitors = normalizeDomains(listFrom(body.competitors)).slice(0, 7);
  const keywords = [...new Set(listFrom(body.keywords))];
  if(keywords.length>5||keywords.some(k=>k.length>150))return Response.json({error:"Maximum five keywords per confirmed request."},{status:400});
  const locationName = clean(body.location_name ?? body.locationName) || "United States";
  const languageCode = clean(body.language_code ?? body.languageCode) || "en";

  if(ownDomain!=="crelavo.com"||!seoMarkets.some(m=>m.engine==="google"&&!m.locationNeedsVerification&&m.locationName===locationName&&(m.languages as readonly string[]).includes(languageCode)))return Response.json({error:"Unsupported market or own domain."},{status:400});
  if (!competitors.length) return Response.json({ error: "At least one competitor domain is required." }, { status: 400 });
  if (!keywords.length) return Response.json({ error: "At least one keyword is required." }, { status: 400 });

  try {
    const devices:("desktop"|"mobile")[]=device==="both"?["desktop","mobile"]:[device];
    const measured=await Promise.all(devices.map(async selected=>{const serpResults=await Promise.all(keywords.map(async keyword=>{
      const result = await getSerpLive({ keyword, locationName, languageCode, device:selected });
      const envelope=result as {status_code?:number;tasks?:Array<{status_code?:number;data?:{device?:string;keyword?:string;location_name?:string;language_code?:string};result?:Array<{items?:unknown[]}>}>};if(envelope.status_code!==20000||envelope.tasks?.[0]?.status_code!==20000||envelope.tasks[0].data?.device!==selected||envelope.tasks[0].data?.keyword!==keyword||envelope.tasks[0].data?.location_name!==locationName||envelope.tasks[0].data?.language_code!==languageCode||!Array.isArray(envelope.tasks[0].result?.[0]?.items))throw Error("SERP data unavailable");
      if((envelope.tasks[0].result?.[0]?.items??[]).some(item=>{const r=item as {type?:string;url?:string};return r?.type==="organic"&&typeof r.url==="string"&&/^https:\/\/(?:www\.)?google\.com\/goto\?/.test(r.url);}))throw Error("SERP destination unresolved");
      return { keyword, result };
    }));return {device:selected,serpResults};}));

    let volumeResults: Record<string, number | null> = {};
    try {
      volumeResults = parseKeywordVolumes(await getKeywordVolume({ keywords, locationName, languageCode }));
    } catch (volumeError) {
      console.warn("DataForSEO search volume enrichment skipped", volumeError instanceof Error ? volumeError.message : volumeError);
    }

    const deviceReports = measured.map(row=>({...buildSeoCompetitorReport({
      ownDomain,
      competitors,
      keywords,
      locationName,
      languageCode,
      serpResults:row.serpResults,
      volumeResults
    }),device:row.device,depth:10}));

    return Response.json({ report:deviceReports[0],deviceReports },{headers:{"Cache-Control":"private, no-store"}});
  } catch (error) {
    return Response.json({error:"Provider data unavailable or incomplete. Check provider billing before retry."},{status:502});
  }
}
