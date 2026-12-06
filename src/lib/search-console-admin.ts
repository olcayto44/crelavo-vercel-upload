import {createSign} from "node:crypto";
export class SearchReportError extends Error{constructor(public code:string,public status=503){super(code)}}
type Row={keys:string[];clicks:number;impressions:number;ctr:number;position:number};
type Fetcher=typeof fetch;
const tokenUrl="https://oauth2.googleapis.com/token",scope="https://www.googleapis.com/auth/webmasters.readonly",base="https://www.googleapis.com/webmasters/v3/sites";
const b64=(o:object)=>Buffer.from(JSON.stringify(o)).toString("base64url");
let auth:{email:string;token:string;until:number}|undefined;
const cache=new Map<string,{until:number;data:unknown}>(),pending=new Map<string,Promise<unknown>>();
function config(){
 const raw=process.env.GA4_SERVICE_ACCOUNT_JSON;if(!raw)throw new SearchReportError("not_configured");
 try{const c=JSON.parse(raw);if(c.type!=="service_account"||typeof c.client_email!=="string"||!c.client_email.endsWith(".iam.gserviceaccount.com")||typeof c.private_key!=="string")throw Error();
 return {email:c.client_email as string,key:(c.private_key as string).replace(/\\n/g,"\n")}}catch{throw new SearchReportError("invalid_credentials")}
}
async function token(c:ReturnType<typeof config>,transport:Fetcher){
 if(auth?.email===c.email&&auth.until>Date.now())return auth.token;
 const iat=Math.floor(Date.now()/1000),unsigned=b64({alg:"RS256",typ:"JWT"})+"."+b64({iss:c.email,scope,aud:tokenUrl,iat,exp:iat+3600});
 let sig:string;try{sig=createSign("RSA-SHA256").update(unsigned).end().sign(c.key).toString("base64url")}catch{throw new SearchReportError("invalid_credentials")}
 const r=await transport(tokenUrl,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:unsigned+"."+sig}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw new SearchReportError("google_auth_failed");
 const d=await r.json();if(typeof d.access_token!=="string"||!d.access_token||!Number.isFinite(Number(d.expires_in)))throw new SearchReportError("google_auth_failed");
 auth={email:c.email,token:d.access_token,until:Date.now()+Math.max(0,Math.min(3600,Number(d.expires_in))-90)*1000};return auth.token;
}
async function call(url:string,t:string,transport:Fetcher,body?:object){
 const r=await transport(url,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+t,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
 const d=await r.json().catch(()=>({}));if(!r.ok){const disabled=JSON.stringify(d.error??{}).includes("SERVICE_DISABLED")||d.error?.errors?.some((x:{reason?:string})=>x.reason==="accessNotConfigured");throw new SearchReportError(disabled?"api_disabled":r.status===403||r.status===404?"property_access_denied":r.status===429?"quota_exceeded":"report_unavailable")}
 return d;
}
function read(d:any,n:number):Row[]{
 if(d.rows===undefined)return [];if(!Array.isArray(d.rows))throw new SearchReportError("invalid_report");
 return d.rows.map((r:any)=>{const keys=r.keys??[];if(!Array.isArray(keys)||keys.length!==n||keys.some((k:unknown)=>typeof k!=="string")||[r.clicks,r.impressions,r.ctr,r.position].some(x=>typeof x!=="number"||!Number.isFinite(x)||x<0)||r.ctr>1)throw new SearchReportError("invalid_report");return {keys,clicks:r.clicks,impressions:r.impressions,ctr:r.ctr,position:r.position}})
}
const shift=(s:string,days:number)=>new Date(Date.parse(s)+days*86400000).toISOString().slice(0,10);
export function searchPeriods(days:7|28|90,now=new Date()){
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Los_Angeles",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
 const val=(type:string)=>parts.find(p=>p.type===type)!.value;
 const end=shift(val("year")+"-"+val("month")+"-"+val("day"),-3);
 const start=shift(end,1-days);
 return {start,end,priorStart:shift(start,-days),priorEnd:shift(start,-1)};
}
const allowed=["sc-domain:crelavo.com","https://www.crelavo.com/","https://crelavo.com/"];
export async function searchConsoleReport(days:7|28|90,transport:Fetcher=fetch){
 const c=config(),period=searchPeriods(days),key=c.email+":"+period.start+":"+period.end;
 const hit=cache.get(key);if(hit&&hit.until>Date.now())return hit.data;
 if(pending.has(key))return pending.get(key);
 const job=(async()=>{
 const t=await token(c,transport),sites=await call(base,t,transport);
 const property=allowed.find(s=>sites.siteEntry?.some((e:{siteUrl:string;permissionLevel:string})=>e.siteUrl===s&&e.permissionLevel!=="siteUnverifiedUser"));
 if(!property)throw new SearchReportError("property_access_denied");
 const endpoint=base+"/"+encodeURIComponent(property)+"/searchAnalytics/query";
 const query=async(dimensions:string[],prior=false,limit=500)=>read(await call(endpoint,t,transport,{startDate:prior?period.priorStart:period.start,endDate:prior?period.priorEnd:period.end,type:"web",dataState:"final",dimensions,rowLimit:limit}),dimensions.length);
 const [total,previousTotal,queries,previous,pages,countries,daily,queryPages]=await Promise.all([query([],false,1),query([],true,1),query(["query"]),query(["query"],true),query(["page"]),query(["country","query"],false,500),query(["date"],false,90),query(["query","page"],false,500)]);
 const prior=new Map(previous.map(r=>[r.keys[0],r]));
 const terms=queries.map(r=>{const p=prior.get(r.keys[0]);return {...r,previousClicks:p?.clicks??null,previousPosition:p?.position??null,clickChange:p?r.clicks-p.clicks:null,rankChange:p?p.position-r.position:null}});
 const lowCTR=terms.filter(r=>r.impressions>=50&&r.ctr<.02).sort((a,b)=>b.impressions-a.impressions).slice(0,50);
 const quickWins=terms.filter(r=>r.impressions>=20&&r.position>=4&&r.position<=20).sort((a,b)=>b.impressions-a.impressions).slice(0,50);
 const commercial=/\b(price|pricing|buy|generator|service|agency|software|tool|paket|fiyat|satın|reklam|oluştur|hizmet|üretim|precio|comprar|generador|herramienta|servicio)\b/i;
 const adCandidates=terms.filter(r=>r.impressions>=20&&commercial.test(r.keys[0])).sort((a,b)=>b.impressions-a.impressions).slice(0,50);
 const groups=new Map<string,{clicks:number;impressions:number;weightedPosition:number;pages:number}>();
 for(const r of pages){let label="Diğer";try{const parts=new URL(r.keys[0]).pathname.split("/").filter(Boolean);if(parts[0]&&/^[a-z]{2}(-[a-z]{2})?$/i.test(parts[0]))parts.shift();label=parts[0]||"Ana sayfa"}catch{}const v=groups.get(label)??{clicks:0,impressions:0,weightedPosition:0,pages:0};v.clicks+=r.clicks;v.impressions+=r.impressions;v.weightedPosition+=r.position*r.impressions;v.pages++;groups.set(label,v)}
 const categories=Array.from(groups,([label,v])=>({label,clicks:v.clicks,impressions:v.impressions,ctr:v.impressions?v.clicks/v.impressions:0,position:v.impressions?v.weightedPosition/v.impressions:0,pages:v.pages})).sort((a,b)=>b.clicks-a.clicks);
 const data={source:"Google Search Console",property,period,updatedAt:new Date().toISOString(),total:total[0]??null,previousTotal:previousTotal[0]??null,terms,pages,countries,daily,queryPages,categories,lowCTR,quickWins,adCandidates,rising:terms.filter(r=>r.clickChange!==null&&r.clickChange>0).sort((a,b)=>b.clickChange!-a.clickChange!).slice(0,50),falling:terms.filter(r=>r.clickChange!==null&&r.clickChange<0).sort((a,b)=>a.clickChange!-b.clickChange!).slice(0,50)};
 cache.clear();cache.set(key,{until:Date.now()+900000,data});return data;
 })();pending.set(key,job);try{return await job}finally{pending.delete(key)}
}

export async function searchCountryDetail(days:7|28|90,country:string,term:string,transport:Fetcher=fetch){
 if(country&&!/^[a-z]{3}$/.test(country)||term.length>200)throw new SearchReportError("invalid_report_request",400);
 const c=config(),period=searchPeriods(days),key="detail:"+c.email+":"+period.start+":"+period.end+":"+country+":"+term;
 const hit=cache.get(key);if(hit&&hit.until>Date.now())return hit.data;if(pending.has(key))return pending.get(key);
 const job=(async()=>{
 const t=await token(c,transport),sites=await call(base,t,transport),property=allowed.find(s=>sites.siteEntry?.some((e:{siteUrl:string;permissionLevel:string})=>e.siteUrl===s&&e.permissionLevel!=="siteUnverifiedUser"));
 if(!property)throw new SearchReportError("property_access_denied");
 const endpoint=base+"/"+encodeURIComponent(property)+"/searchAnalytics/query";
 const query=async(dimensions:string[],limit:number,withTerm=false,prior=false,allCountries=false)=>{
 const filters=[...(country&&!allCountries?[{dimension:"country",operator:"equals",expression:country}]:[]),...(withTerm&&term?[{dimension:"query",operator:"equals",expression:term}]:[])];
 return read(await call(endpoint,t,transport,{startDate:prior?period.priorStart:period.start,endDate:prior?period.priorEnd:period.end,type:"web",dataState:"final",dimensions,rowLimit:limit,...(filters.length?{dimensionFilterGroups:[{filters}]}:{})}),dimensions.length)};
 const [total,countryTotals,terms,previous,triples,daily]=await Promise.all([query([],1),query(["country"],250,false,false,true),query(["query"],500),query(["query"],500,false,true),query(["query","country","page"],500,true),term?query(["date"],90,true):Promise.resolve([])]);
 const map=new Map(previous.map(r=>[r.keys[0],r]));
 const rising=terms.flatMap(r=>{const p=map.get(r.keys[0]);if(!p||r.impressions<5||p.impressions<5||!(r.clicks>p.clicks||p.position-r.position>=2))return [];return [{...r,clickChange:r.clicks-p.clicks,rankChange:p.position-r.position,recommendation:r.position<=20?"İlgili sayfanın arama niyetini, başlığını ve iç bağlantılarını incele.":"İlgili sayfanın içerik kapsamını ve indekslenmesini incele."}]}).sort((a,b)=>b.clickChange-a.clickChange||b.rankChange-a.rankChange).slice(0,30);
 const data={property,period,country,term,updatedAt:new Date().toISOString(),total:total[0]??null,countryTotals,terms,triples,daily,rising,limit:500};
 if(cache.size>64)cache.clear();cache.set(key,{until:Date.now()+300000,data});return data;
 })();pending.set(key,job);try{return await job}finally{pending.delete(key)}
}

/** Read the existing sitemap registration using the existing readonly Search Console scope. */
export async function readCrelavoSitemapRegistration(transport:Fetcher=fetch){
 const c=config(),t=await token(c,transport),sites=await call(base,t,transport);
 const property=allowed.find(s=>sites.siteEntry?.some((e:{siteUrl:string;permissionLevel:string})=>e.siteUrl===s&&e.permissionLevel!=="siteUnverifiedUser"));
 if(!property)throw new SearchReportError("property_access_denied");
 const d=await call(base+"/"+encodeURIComponent(property)+"/sitemaps",t,transport);
 const entries=d.sitemap??[];
 if(!Array.isArray(entries))throw new SearchReportError("invalid_report");
 const row=entries.find((r:any)=>r.path==="https://www.crelavo.com/sitemap.xml");
 const count=(v:unknown)=>typeof v==="number"||typeof v==="string"?Number.isSafeInteger(Number(v))&&Number(v)>=0?Number(v):null:null;
 return {property,registered:!!row,lastSubmitted:typeof row?.lastSubmitted==="string"?row.lastSubmitted:null,lastDownloaded:typeof row?.lastDownloaded==="string"?row.lastDownloaded:null,pending:typeof row?.isPending==="boolean"?row.isPending:null,errors:count(row?.errors),warnings:count(row?.warnings),scope:"readonly" as const};
}
