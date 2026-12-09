import {createSign} from "node:crypto";
const tokenUrl="https://oauth2.googleapis.com/token";
const root="https://www.googleapis.com/webmasters/v3/sites";
const b64=(v:unknown)=>Buffer.from(JSON.stringify(v)).toString("base64url");
export function searchConsoleWindows(now:Date=new Date()){
 const date=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Los_Angeles",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
 const part=(type:string)=>date.find(p=>p.type===type)!.value;
 const day=new Date(part("year")+"-"+part("month")+"-"+part("day")+"T00:00:00Z");
 const ago=(n:number)=>new Date(day.getTime()-n*86400000).toISOString().slice(0,10);
 return {current:{startDate:ago(10),endDate:ago(4)},previous:{startDate:ago(17),endDate:ago(11)}};
}
async function token(raw:string){
 const account=JSON.parse(raw);if(account.type!=="service_account"||typeof account.client_email!=="string"||!account.client_email.endsWith(".gserviceaccount.com")||typeof account.private_key!=="string")throw Error("invalid_configuration");
 const iat=Math.floor(Date.now()/1000),claim=b64({alg:"RS256",typ:"JWT"})+"."+b64({iss:account.client_email,scope:"https://www.googleapis.com/auth/webmasters.readonly",aud:tokenUrl,iat,exp:iat+3600});
 const assertion=claim+"."+createSign("RSA-SHA256").update(claim).end().sign(account.private_key).toString("base64url");
 const res=await fetch(tokenUrl,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion}),cache:"no-store",signal:AbortSignal.timeout(8000)});if(!res.ok)throw Error("oauth_http_"+res.status);
 const data=await res.json();if(typeof data.access_token!=="string")throw Error("token_missing");return data.access_token as string;
}
type Metrics={clicks:number;impressions:number;ctr:number;position:number};
type Row=Metrics&{keys:string[]};
export function parseSearchConsoleRows(value:unknown,keyCount:number):Row[]{
 if(!value||typeof value!=="object"||Array.isArray(value))throw Error("invalid_google_response");const obj=value as {rows?:unknown};
 if(obj.rows===undefined)return [];if(!Array.isArray(obj.rows))throw Error("invalid_google_response");
 return obj.rows.map(row=>{if(!row||typeof row!=="object")throw Error("invalid_google_row");const r=row as Partial<Row>;const keys=r.keys??[];if(!Array.isArray(keys)||keys.length!==keyCount||keys.some(k=>typeof k!=="string")||typeof r.clicks!=="number"||!Number.isFinite(r.clicks)||r.clicks<0||typeof r.impressions!=="number"||!Number.isFinite(r.impressions)||r.impressions<0||typeof r.ctr!=="number"||!Number.isFinite(r.ctr)||r.ctr<0||r.ctr>1||typeof r.position!=="number"||!Number.isFinite(r.position)||r.position<0)throw Error("invalid_google_row");return {keys,clicks:r.clicks,impressions:r.impressions,ctr:r.ctr,position:r.position};});
}
export async function readSearchConsole(country:string|null){
 const raw=process.env.GA4_SERVICE_ACCOUNT_JSON;if(!raw)throw Error("not_configured");const access=await token(raw),headers={"Authorization":"Bearer "+access,"Content-Type":"application/json"};
 const sites=await fetch(root,{headers,cache:"no-store",signal:AbortSignal.timeout(8000)});if(!sites.ok)throw Error("gsc_http_"+sites.status);const data=await sites.json();
 const allowed=["sc-domain:crelavo.com","https://www.crelavo.com/","https://crelavo.com/"];const property=allowed.find(p=>Array.isArray(data.siteEntry)&&data.siteEntry.some((s:{siteUrl?:string;permissionLevel?:string})=>s.siteUrl===p&&["siteOwner","siteFullUser","siteRestrictedUser"].includes(s.permissionLevel??"")));if(!property)throw Error("crelavo_property_not_authorized");
 const windows=searchConsoleWindows();
 const read=async(window:{startDate:string;endDate:string},dimensions:string[],rowLimit:number,filter:string|null=country)=>{
 const res=await fetch(root+"/"+encodeURIComponent(property)+"/searchAnalytics/query",{method:"POST",headers,body:JSON.stringify({...window,type:"web",dataState:"final",dimensions,rowLimit,...(filter?{dimensionFilterGroups:[{filters:[{dimension:"country",operator:"equals",expression:filter.toLowerCase()}]}]}:{})}),cache:"no-store",signal:AbortSignal.timeout(15000)});if(!res.ok)throw Error("gsc_http_"+res.status);return parseSearchConsoleRows(await res.json(),dimensions.length);
 };
 const [current,previous,queries,pages,countries]=await Promise.all([read(windows.current,[],1),read(windows.previous,[],1),read(windows.current,["query","page"],100),read(windows.current,["page"],50),read(windows.current,["country"],100,null)]);
 return {source:"Google Search Console",property,country,checkedAt:new Date().toISOString(),windows,current:current[0]??null,previous:previous[0]??null,queries,pages,countries,limitations:"Finalized web-search data with 4-day lag. Position is an impression-weighted average, not a live SERP rank. Query/page rows are limited and may omit anonymized queries; missing rows are not zero. Countries are not cities."};
}
