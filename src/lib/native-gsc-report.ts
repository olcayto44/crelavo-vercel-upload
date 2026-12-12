// Native read-only Search Console. Reuse the existing service account, never export its key.
import {createSign} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
const base="https://www.googleapis.com/webmasters/v3",tokenUrl="https://oauth2.googleapis.com/token";
export const gscMarkets=["tur","usa","sgp","chn","are","qat","gbr","can","aus","deu","fra","esp","bra","ind"] as const;
export const gscDevices=["MOBILE","DESKTOP","TABLET"] as const;
export const inspectPaths=["/","/tr/cubuk-adam-animasyonu","/ai-video-generator","/tr/yapay-zeka-video-uretici","/products/ai-product-photography","/tr/yapay-zeka-urun-fotografi","/ai-product-video-generator","/products/video-tools","/products/avatar","/products/lip-sync","/ai-website-builder","/zh/ai-video-generator","/ar/text-to-video","/alternatives/best-ecommerce-video-creation-tools","/alternatives/best-ai-product-video-generators","/ai-website-builder-for-ecommerce"] as const;
export const gscRevision="device-index-geo-v2";
export const gscKey="native_gsc_snapshot_v1";
const b64=(x:object)=>Buffer.from(JSON.stringify(x)).toString("base64url");
export function settledGscDates(now:Date){
 const day=new Date(now);day.setUTCDate(day.getUTCDate()-3);const endDate=day.toISOString().slice(0,10);
 day.setUTCDate(day.getUTCDate()-27);return {startDate:day.toISOString().slice(0,10),endDate};
}
type Row={keys:string[];clicks:number;impressions:number;ctr:number;position:number};
export function checkedGscRows(raw:unknown,count:number,max:number):Row[]{
 if(!raw||typeof raw!=="object")throw Error("GSC_RESPONSE");
 const rows=(raw as {rows?:unknown}).rows??[];
 if(!Array.isArray(rows)||rows.length>max)throw Error("GSC_RESPONSE");
 return rows.map(x=>{
  if(!x||typeof x!=="object")throw Error("GSC_RESPONSE");
  const keys=x.keys??[];
  if(!Array.isArray(keys)||keys.length!==count||keys.some((k:unknown)=>typeof k!=="string"||k.length>2048)||!Number.isSafeInteger(x.clicks)||x.clicks<0||!Number.isSafeInteger(x.impressions)||x.impressions<0||x.clicks>x.impressions||!Number.isFinite(x.ctr)||x.ctr<0||x.ctr>1||!Number.isFinite(x.position)||x.position<0)throw Error("GSC_RESPONSE");
  return {keys,clicks:x.clicks,impressions:x.impressions,ctr:x.ctr,position:x.position};
 });
}
async function json(url:string,init:RequestInit){
 const r=await fetch(url,{...init,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error("GSC_HTTP_"+r.status);
 const reader=r.body?.getReader();if(!reader)throw Error("GSC_RESPONSE");
 const parts:Uint8Array[]=[];let n=0;
 try{while(true){const a=await reader.read();if(a.done)break;n+=a.value.byteLength;if(n>2000000)throw Error("GSC_RESPONSE");parts.push(a.value);}}finally{await reader.cancel().catch(()=>{});}
 return JSON.parse(Buffer.concat(parts).toString("utf8"));
}
async function auth(scope="https://www.googleapis.com/auth/webmasters.readonly"){
 const raw=process.env.GA4_SERVICE_ACCOUNT_JSON?.trim();if(!raw)throw Error("GSC_CREDENTIAL_MISSING");
 let cfg;try{cfg=JSON.parse(raw);}catch{try{cfg=JSON.parse(Buffer.from(raw,"base64").toString("utf8"));}catch{throw Error("GSC_CREDENTIAL_INVALID");}}
 if(cfg.type!=="service_account"||typeof cfg.client_email!=="string"||!cfg.client_email.endsWith(".gserviceaccount.com")||typeof cfg.private_key!=="string"||cfg.token_uri!==tokenUrl)throw Error("GSC_CREDENTIAL_INVALID");
 const now=Math.floor(Date.now()/1000),head=b64({alg:"RS256",typ:"JWT"}),body=b64({iss:cfg.client_email,scope,aud:tokenUrl,iat:now,exp:now+600});
 const unsigned=head+"."+body,signature=createSign("RSA-SHA256").update(unsigned).sign(cfg.private_key,"base64url");
 const result=await json(tokenUrl,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:unsigned+"."+signature})});
 if(typeof result.access_token!=="string"||result.access_token.length<10||result.access_token.length>8192)throw Error("GSC_TOKEN");
 return result.access_token as string;
}
export async function readNativeGsc(){
 const token=await auth(),headers={Authorization:"Bearer "+token,"Content-Type":"application/json"};
 const list=await json(base+"/sites",{headers});
 const sites=Array.isArray(list.siteEntry)?list.siteEntry:[];
 const property=["sc-domain:crelavo.com","https://www.crelavo.com/","https://crelavo.com/"].find(s=>sites.some((x:{siteUrl?:string;permissionLevel?:string})=>x.siteUrl===s&&["siteOwner","siteFullUser","siteRestrictedUser"].includes(x.permissionLevel??"")));
 if(!property)throw Error("GSC_PROPERTY_NOT_GRANTED");
 const dates=settledGscDates(new Date());
 const query=async(dimensions:string[],limit:number,country?:string,device?:string)=>checkedGscRows(await json(base+"/sites/"+encodeURIComponent(property)+"/searchAnalytics/query",{method:"POST",headers,body:JSON.stringify({...dates,type:"web",dataState:"final",dimensions,rowLimit:limit,...((country||device)?{dimensionFilterGroups:[{filters:[...(country?[{dimension:"country",operator:"equals",expression:country}]:[]),...(device?[{dimension:"device",operator:"equals",expression:device}]:[])]}]}:{})})}),dimensions.length,limit);
 const [total,countries,days,...markets]=await Promise.all([query([],1),query(["country"],250),query(["date"],28),...gscMarkets.map(c=>query(["query","page"],100,c))]);
 // Each market is a top-row sample, not all queries or search volumes.
 const marketRows=Object.fromEntries(gscMarkets.map((c,i)=>[c,markets[i].filter(r=>{try{const u=new URL(r.keys[1]);return u.protocol==="https:"&&["crelavo.com","www.crelavo.com"].includes(u.hostname)&&!u.username&&!u.password;}catch{return false;}})]));
 const [deviceData,indexing,geo]=await Promise.allSettled([readDeviceRows(query),readIndexing(property,headers),readGeoReferrals(dates)]);
 return {state:"complete",revision:gscRevision,source:"Google Search Console API (read-only)",property,...dates,checkedAt:new Date().toISOString(),total:total[0]??null,countries,days,markets:marketRows,marketRowLimit:100,coverage:"top_returned_rows_not_complete_query_inventory",deviceData:deviceData.status==="fulfilled"?deviceData.value:{state:"unavailable"},indexing:indexing.status==="fulfilled"?indexing.value:{state:"unavailable"},geo:geo.status==="fulfilled"?geo.value:{state:"unavailable"}};
}
export async function recordNativeGscSnapshot(){
 if(process.env.VERCEL_ENV!=="production"||!process.env.GA4_SERVICE_ACCOUNT_JSON||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!=="https://yahegfagwxvixjnybkaw.supabase.co")return;
 const db=supabaseAdmin(),day=new Date().toISOString().slice(0,10),claim=gscKey+":claim:"+gscRevision+":"+day;
 const lock=await db.from("platform_configs").insert({key:claim,value:{state:"claimed",day},description:"One read-only GSC collection per UTC day"}).select("key").single();
 if(lock.error)return;
 let report;try{report=await readNativeGsc();}catch(err){const message=err instanceof Error&&/^GSC_[A-Z0-9_]+$/.test(err.message)?err.message:"GSC_UNAVAILABLE";report={state:"unavailable",source:"Google Search Console API (read-only)",checkedAt:new Date().toISOString(),reason:message};}
 const saved=await db.from("platform_configs").upsert({key:report.state==="complete"?gscKey:gscKey+":last_error",value:report,description:"Owner-only native Search Console snapshot",updated_at:new Date().toISOString()},{onConflict:"key"});
 if(saved.error)throw Error("GSC_STORAGE");
 console.info("native_gsc_snapshot",report.state);
}

type Query=(dimensions:string[],limit:number,country?:string,device?:string)=>Promise<Row[]>;
function ownPage(row:Row){try{const u=new URL(row.keys[1]);return u.origin==="https://www.crelavo.com"&&!u.username&&!u.password;}catch{return false;}}
async function readDeviceRows(query:Query){
 const [totals,countryDevice,...samples]=await Promise.all([query(["device"],3),query(["country","device"],750),...gscMarkets.flatMap(c=>gscDevices.slice(0,2).map(d=>query(["query","page"],100,c,d)))]);
 return {state:"complete",totals,countryDevice,markets:Object.fromEntries(gscMarkets.map((c,i)=>[c,{MOBILE:samples[i*2].filter(ownPage),DESKTOP:samples[i*2+1].filter(ownPage)}])),rowLimit:100,coverage:"top_rows_per_country_device_not_complete_inventory"};
}
function boundedString(x:unknown,max=500){return typeof x==="string"?x.slice(0,max):null;}
async function readIndexing(property:string,headers:Record<string,string>){
 const rows=await Promise.all(inspectPaths.map(async path=>{
  const url="https://www.crelavo.com"+path;
  try{
   const r=await json("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect",{method:"POST",headers,body:JSON.stringify({inspectionUrl:url,siteUrl:property,languageCode:"en-US"})});
   const x=r.inspectionResult?.indexStatusResult;
   if(!x||typeof x.verdict!=="string")throw Error("GSC_INSPECTION");
   return {url,state:"observed",verdict:boundedString(x.verdict),coverage:boundedString(x.coverageState),indexingState:boundedString(x.indexingState),robots:boundedString(x.robotsTxtState),fetchState:boundedString(x.pageFetchState),crawler:boundedString(x.crawledAs),lastCrawl:boundedString(x.lastCrawlTime),googleCanonical:boundedString(x.googleCanonical,2048),userCanonical:boundedString(x.userCanonical,2048)};
  }catch(err){return {url,state:"unavailable",reason:err instanceof Error&&/^GSC_[A-Z0-9_]+$/.test(err.message)?err.message:"GSC_INSPECTION_UNAVAILABLE"};}
 }));
 return {state:rows.every(x=>x.state==="observed")?"complete":rows.some(x=>x.state==="observed")?"partial":"unavailable",source:"Google URL Inspection: indexed version, not live mobile usability test",rows};
}
export function aiReferralSource(value:unknown){
 const v=typeof value==="string"?value.toLowerCase().trim().replace(/^www\./,""):"";
 if(["chatgpt.com","chat.openai.com","chatgpt"].includes(v))return "ChatGPT";
 if(["gemini.google.com","gemini"].includes(v))return "Gemini";
 if(["perplexity.ai","perplexity"].includes(v))return "Perplexity";
 if(["claude.ai","claude"].includes(v))return "Claude";
 if(["copilot.microsoft.com","copilot"].includes(v))return "Copilot";
 return null;
}
async function readGeoReferrals(dates:{startDate:string;endDate:string}){
 const property=process.env.GA4_PROPERTY_ID?.trim().replace(/^properties\//,"");
 if(!property||!/^\d{5,15}$/.test(property))throw Error("GA4_PROPERTY_MISSING");
 const token=await auth("https://www.googleapis.com/auth/analytics.readonly");
 const sources=["chatgpt.com","chat.openai.com","chatgpt","gemini.google.com","gemini","perplexity.ai","www.perplexity.ai","perplexity","claude.ai","claude","copilot.microsoft.com","copilot"];
 const raw=await json("https://analyticsdata.googleapis.com/v1beta/properties/"+property+":runReport",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({dateRanges:[dates],dimensions:[{name:"sessionSource"},{name:"deviceCategory"}],metrics:[{name:"sessions"}],dimensionFilter:{filter:{fieldName:"sessionSource",inListFilter:{values:sources,caseSensitive:false}}},limit:100})});
 const rows=raw.rows??[];
 if(!Array.isArray(rows)||rows.length>100)throw Error("GA4_RESPONSE");
 const data=rows.flatMap((r:{dimensionValues?:{value?:string}[];metricValues?:{value?:string}[]})=>{const source=aiReferralSource(r.dimensionValues?.[0]?.value),device=r.dimensionValues?.[1]?.value,sessions=Number(r.metricValues?.[0]?.value);if(!source||!device||!["desktop","mobile","tablet"].includes(device)||!Number.isSafeInteger(sessions)||sessions<0)return [];return [{source,device,sessions}];});
 return {state:"complete",source:"GA4 attributed AI assistant referral sessions, not assistant answer rankings or citations",thresholded:raw.metadata?.subjectToThresholding===true,otherRowLoss:raw.metadata?.dataLossFromOtherRow===true,rows:data};
}
