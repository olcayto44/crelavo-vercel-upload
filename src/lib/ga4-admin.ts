import {createSign} from "node:crypto";
type Obj=Record<string,unknown>;
type Credentials={property:string;email:string;key:string};
export class GA4Error extends Error {constructor(public code:string,public status=503){super(code)}}
const obj=(x:unknown):Obj=>x!==null&&typeof x==="object"&&!Array.isArray(x)?x as Obj:{};
const asArray=(x:unknown)=>Array.isArray(x)?x:[];
function config():Credentials{
 const property=(process.env.GA4_PROPERTY_ID??"").trim(),raw=process.env.GA4_SERVICE_ACCOUNT_JSON??"";
 if(!property||!raw)throw new GA4Error("not_configured");
 if(!/^[0-9]{1,20}$/.test(property))throw new GA4Error("invalid_property");
 let c:Obj;try{c=obj(JSON.parse(raw))}catch{throw new GA4Error("invalid_credentials")}
 const email=String(c.client_email??""),key=String(c.private_key??"").replace(/\\n/g,"\n");
 if(c.type!=="service_account"||!email.endsWith(".iam.gserviceaccount.com")||!key.startsWith("-----BEGIN PRIVATE KEY-----"))throw new GA4Error("invalid_credentials");
 return {property,email,key};
}
type Fetcher=typeof fetch;
const TOKEN="https://oauth2.googleapis.com/token",SCOPE="https://www.googleapis.com/auth/analytics.readonly";
const b64=(v:object)=>Buffer.from(JSON.stringify(v)).toString("base64url");
let tokenCache:{email:string;value:string;until:number}|undefined;
let tokenPending:Promise<string>|undefined;
async function token(c:Credentials,transport:Fetcher){
 if(tokenCache?.email===c.email&&tokenCache.until>Date.now())return tokenCache.value;
 if(tokenPending)return tokenPending;
 tokenPending=(async()=>{
  const now=Math.floor(Date.now()/1000);
  const head=b64({alg:"RS256",typ:"JWT"}),body=b64({iss:c.email,scope:SCOPE,aud:TOKEN,iat:now,exp:now+3600});
  const unsigned=head+"."+body;let signature:string;
  try{signature=createSign("RSA-SHA256").update(unsigned).end().sign(c.key).toString("base64url")}catch{throw new GA4Error("invalid_credentials")}
  const r=await transport(TOKEN,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:unsigned+"."+signature}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw new GA4Error(r.status===429?"quota_exceeded":"google_auth_failed");
  const d=obj(await r.json());if(typeof d.access_token!=="string"||!d.access_token||!Number.isFinite(Number(d.expires_in))||Number(d.expires_in)<=0)throw new GA4Error("google_auth_failed");
  tokenCache={email:c.email,value:d.access_token,until:Date.now()+Math.max(0,Math.min(Number(d.expires_in),3600)-90)*1000};
  return d.access_token;
 })();
 try{return await tokenPending}finally{tokenPending=undefined}
}
function classify(status:number,d:Obj){
 const reasons=asArray(obj(d.error).details).map(x=>String(obj(x).reason??""));
 if(status===403&&reasons.includes("SERVICE_DISABLED"))return "api_disabled";
 if(status===403||status===404)return "property_access_denied";
 if(status===401)return "google_auth_failed";
 if(status===429)return "quota_exceeded";
 return "report_unavailable";
}
async function call(c:Credentials,t:string,method:"runRealtimeReport"|"runReport"|"batchRunReports",body:Obj,transport:Fetcher){
 const r=await transport("https://analyticsdata.googleapis.com/v1beta/properties/"+c.property+":"+method,{method:"POST",headers:{Authorization:"Bearer "+t,"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
 const d=obj(await r.json().catch(()=>({})));if(!r.ok)throw new GA4Error(classify(r.status,d));return d;
}
function number(x:unknown){const s=obj(x).value;if(typeof s!=="string"||s.trim()===""||!Number.isFinite(Number(s))||Number(s)<0)throw new GA4Error("invalid_report");return Number(s)}
function rows(d:Obj,metrics:string[],dimensions:string[]){
 const mh=asArray(d.metricHeaders).map(x=>obj(x).name),dh=asArray(d.dimensionHeaders).map(x=>obj(x).name);
 if(mh.length!==metrics.length||metrics.some((n,i)=>mh[i]!==n)||dh.length!==dimensions.length||dimensions.some((n,i)=>dh[i]!==n))throw new GA4Error("invalid_report");
 const raw=asArray(d.rows);
 return raw.map(item=>{const r=obj(item),v=asArray(r.metricValues),k=asArray(r.dimensionValues);if(v.length!==metrics.length||k.length!==dimensions.length)throw new GA4Error("invalid_report");
 const labels=k.map(x=>String(obj(x).value??"").slice(0,500));return {labels,values:v.map(number)};});
}
function single(d:Obj,metrics:string[]){
 const r=rows(d,metrics,[]);if(r.length>1)throw new GA4Error("invalid_report");
 if(!r.length&&Number(d.rowCount??0)!==0)throw new GA4Error("invalid_report");
 return r[0]?.values??metrics.map(()=>0);
}
const observed=()=>new Date().toISOString();
const metric=(name:string)=>({name});
const dim=(name:string)=>({name});
const caches=new Map<string,{until:number;value:unknown}>();
const pending=new Map<string,Promise<unknown>>();
async function cached<T>(key:string,ttl:number,load:()=>Promise<T>):Promise<T>{
 if(caches.size>128){for(const [k,v] of caches){if(v.until<=Date.now())caches.delete(k)}if(caches.size>128)caches.delete(caches.keys().next().value!)}
 const hit=caches.get(key);if(hit&&hit.until>Date.now())return hit.value as T;
 const old=pending.get(key);if(old)return old as Promise<T>;
 const p=load();pending.set(key,p);
 try{const value=await p;caches.set(key,{until:Date.now()+ttl,value});return value}finally{pending.delete(key)}
}
export async function ga4Realtime(transport:Fetcher=fetch){
 const c=config();
 return cached("live:"+c.property+":"+c.email,25000,async()=>{
 const t=await token(c,transport);
 const query=(startMinutesAgo:number)=>call(c,t,"runRealtimeReport",{metrics:[metric("activeUsers")],minuteRanges:[{startMinutesAgo,endMinutesAgo:0}]},transport);
 const [a,b]=await Promise.all([query(4),query(29)]);
 return {source:"Google Analytics 4",scope:"property",updatedAt:observed(),active5Minutes:single(a,["activeUsers"])[0],active30Minutes:single(b,["activeUsers"])[0]};
 });
}
export type GA4Range={startDate:string;endDate:string};
export function parseGA4Range(start:string|null,end:string|null):GA4Range|undefined{
 if(start===null&&end===null)return undefined;
 const valid=(v:string|null):v is string=>!!v&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 if(!valid(start)||!valid(end)||Date.parse(start)>Date.parse(end)||Date.parse(end)-Date.parse(start)>89*86400000||Date.parse(end)>Date.now()+86400000)throw new GA4Error("invalid_report_request",400);
 return {startDate:start,endDate:end};
}
export async function ga4History(days:1|7|30,transport:Fetcher=fetch,range?:GA4Range){
 const c=config();
 return cached("history:"+c.property+":"+c.email+":"+days+":"+(range?range.startDate+":"+range.endDate:"preset"),300000,async()=>{
 const t=await token(c,transport);
 const totals=["totalUsers","activeUsers","sessions","screenPageViews","averageSessionDuration"];
 const daily=["activeUsers","sessions","screenPageViews"];
 const breakdown=["activeUsers","sessions","screenPageViews"];
 const dateRanges=[range??{startDate:days===1?"today":(days-1)+"daysAgo",endDate:"today"}];
 const query=(dimensions:string[],metrics:string[],limit:number,sort:string,ascending=false)=>({dateRanges,dimensions:dimensions.map(dim),metrics:metrics.map(metric),limit:String(limit),...(sort?{orderBys:[ascending?{dimension:{dimensionName:sort},desc:false}:{metric:{metricName:sort},desc:true}]}:{})});
 const specs=[{d:[],m:totals,q:query([],totals,1,"")},{d:["date"],m:daily,q:query(["date"],daily,90,"date",true)},{d:["pagePath"],m:["screenPageViews","activeUsers"],q:query(["pagePath"],["screenPageViews","activeUsers"],20,"screenPageViews")},{d:["country"],m:breakdown,q:query(["country"],breakdown,20,"activeUsers")},{d:["sessionSourceMedium"],m:breakdown,q:query(["sessionSourceMedium"],breakdown,20,"sessions")}];
 const [batch,devices]=await Promise.all([call(c,t,"batchRunReports",{requests:specs.map(s=>s.q)},transport),call(c,t,"runReport",query(["deviceCategory"],breakdown,10,"activeUsers"),transport)]);
 const reports=asArray(batch.reports);if(reports.length!==5)throw new GA4Error("invalid_report");
 const vals=single(obj(reports[0]),totals);
 const series=(i:number)=>rows(obj(reports[i]),specs[i].m,specs[i].d);
 const list=(r:ReturnType<typeof rows>)=>r.map(x=>({label:x.labels[0],activeUsers:x.values[0],sessions:x.values[1],pageViews:x.values[2]}));
 const md=obj(obj(reports[0]).metadata);
 return {source:"Google Analytics 4",scope:"property",updatedAt:observed(),days,timeZone:typeof md.timeZone==="string"?md.timeZone:null,totals:{totalUsers:vals[0],activeUsers:vals[1],sessions:vals[2],pageViews:vals[3],averageSessionDuration:vals[4]},daily:series(1).map(x=>({date:x.labels[0],activeUsers:x.values[0],sessions:x.values[1],pageViews:x.values[2]})),pages:series(2).map(x=>({label:x.labels[0],pageViews:x.values[0],activeUsers:x.values[1]})),countries:list(series(3)),sources:list(series(4)),devices:list(rows(devices,breakdown,["deviceCategory"])),thresholded:reports.some(x=>obj(obj(x).metadata).subjectToThresholding===true)||obj(devices.metadata).subjectToThresholding===true};
 });
}

export async function ga4MinuteTrend(transport:Fetcher=fetch){
 const c=config();return cached("minute:"+c.property+":"+c.email,25000,async()=>{
 const t=await token(c,transport);
 const d=await call(c,t,"runRealtimeReport",{dimensions:[dim("minutesAgo")],metrics:[metric("activeUsers")],limit:"30"},transport);
 const values=rows(d,["activeUsers"],["minutesAgo"]).map(r=>({minutesAgo:Number(r.labels[0]),activeUsers:r.values[0]}));
 if(values.some(v=>!Number.isInteger(v.minutesAgo)||v.minutesAgo<0||v.minutesAgo>29))throw new GA4Error("invalid_report");
 return {updatedAt:observed(),minutes:values.sort((a,b)=>b.minutesAgo-a.minutesAgo)};
 });
}
export async function ga4Advanced(days:1|7|30,transport:Fetcher=fetch,range?:GA4Range){
 const c=config();return cached("advanced:"+c.property+":"+c.email+":"+days+":"+(range?range.startDate+":"+range.endDate:"preset"),300000,async()=>{
 const t=await token(c,transport);
 const selected=range??{startDate:days===1?"today":(days-1)+"daysAgo",endDate:"today"};
 const shift=(v:string,n:number)=>new Date(Date.parse(v)-n*86400000).toISOString().slice(0,10);
 const count=range?Math.round((Date.parse(range.endDate)-Date.parse(range.startDate))/86400000)+1:days;
 const prior=range?{startDate:shift(range.startDate,count),endDate:shift(range.endDate,count)}:{startDate:(days*2-1)+"daysAgo",endDate:days+"daysAgo"};
 const totals=["totalUsers","activeUsers","sessions","screenPageViews","averageSessionDuration"];
 const basic=["activeUsers","sessions","screenPageViews"];
 const q=(d:string[],m:string[],limit:number,sort?:string,dates=selected)=>({dateRanges:[dates],dimensions:d.map(dim),metrics:m.map(metric),limit:String(limit),...(sort?{orderBys:[{metric:{metricName:sort},desc:true}]}:{})});
 const specs=[{d:[],m:totals,q:q([],totals,1,undefined,prior)},{d:["countryId","country"],m:basic,q:q(["countryId","country"],basic,250,"activeUsers")},{d:["country","city"],m:basic,q:q(["country","city"],basic,50,"activeUsers")},{d:["sessionSourceMedium","sessionCampaignName"],m:basic,q:q(["sessionSourceMedium","sessionCampaignName"],basic,50,"sessions")}];
 const b=await call(c,t,"batchRunReports",{requests:specs.map(s=>s.q)},transport);
 const reports=asArray(b.reports);if(reports.length!==specs.length)throw new GA4Error("invalid_report");
 const p=single(obj(reports[0]),totals);
 const read=(i:number)=>rows(obj(reports[i]),specs[i].m,specs[i].d);
 const values=(v:number[])=>({activeUsers:v[0],sessions:v[1],pageViews:v[2]});
 return {updatedAt:observed(),selected,prior,previous:{totalUsers:p[0],activeUsers:p[1],sessions:p[2],pageViews:p[3],averageSessionDuration:p[4]},countries:read(1).map(r=>({code:r.labels[0],label:r.labels[1],...values(r.values)})),cities:read(2).map(r=>({label:r.labels[1]+" · "+r.labels[0],...values(r.values)})),campaigns:read(3).map(r=>({source:r.labels[0],campaign:r.labels[1],...values(r.values)})),thresholded:reports.some(x=>obj(obj(x).metadata).subjectToThresholding===true)};
 });
}

// Separate URL report: event-level referrers are not session landing attribution.
export async function ga4Paths(days:1|7|30,transport:Fetcher=fetch,range?:GA4Range){
 const c=config();return cached("paths:"+c.property+":"+c.email+":"+days+":"+(range?range.startDate+":"+range.endDate:"preset"),300000,async()=>{
 const t=await token(c,transport),dateRanges=[range??{startDate:days===1?"today":(days-1)+"daysAgo",endDate:"today"}];
 const specs=[
 {id:"pages",d:["pagePath"],m:["screenPageViews","activeUsers"],sort:"screenPageViews"},
 {id:"entries",d:["landingPage","sessionSourceMedium"],m:["sessions","activeUsers"],sort:"sessions"},
 {id:"referrers",d:["pageReferrer"],m:["screenPageViews"],sort:"screenPageViews"}
 ];
 const safeRef=(raw:string)=>{try{const u=new URL(raw);if(!["http:","https:"].includes(u.protocol)||u.username||u.password)return null;if(u.hostname==="crelavo.com"||u.hostname.endsWith(".crelavo.com")||u.hostname.endsWith(".vercel.app"))return null;return (u.origin+u.pathname).slice(0,500)}catch{return null}};
 const reports=await Promise.allSettled(specs.map(async x=>{
 const result=await call(c,t,"runReport",{dateRanges,dimensions:x.d.map(dim),metrics:x.m.map(metric),limit:"100",orderBys:[{metric:{metricName:x.sort},desc:true}],...(x.id==="referrers"?{dimensionFilter:{notExpression:{filter:{fieldName:"pageReferrer",stringFilter:{matchType:"FULL_REGEXP",value:"https?://([a-zA-Z0-9-]+[.])*crelavo[.]com(:[0-9]+)?(/.*)?",caseSensitive:false}}}}}:{})},transport);
 return {rows:rows(result,x.m,x.d),thresholded:obj(result.metadata).subjectToThresholding===true,truncated:Number(result.rowCount??0)>100};
 }));
 const get=(i:number)=>reports[i].status==="fulfilled"?reports[i].value:null;
 const pages=get(0),entries=get(1),referrers=get(2);
 const grouped=new Map<string,number>();
 for(const r of referrers?.rows??[]){const label=safeRef(r.labels[0]);if(label)grouped.set(label,(grouped.get(label)??0)+r.values[0])}
 return {updatedAt:observed(),pages:pages?pages.rows.map(r=>({path:r.labels[0],views:r.values[0],users:r.values[1]})):null,entries:entries?entries.rows.map(r=>({path:r.labels[0],source:r.labels[1],sessions:r.values[0],users:r.values[1]})):null,referrers:referrers?[...grouped].map(([url,views])=>({url,views})).sort((a,b)=>b.views-a.views):null,thresholded:reports.some(r=>r.status==="fulfilled"&&r.value.thresholded),truncated:reports.some(r=>r.status==="fulfilled"&&r.value.truncated)};
 });
}

export async function ga4PaidSearchTerms(days:7|28|90,transport:Fetcher=fetch){
 const c=config();return cached("paid-search:"+c.property+":"+c.email+":"+days,900000,async()=>{
 const t=await token(c,transport),d=["sessionGoogleAdsQuery","sessionGoogleAdsCampaignName"],m=["sessions","activeUsers","screenPageViews"];
 const report=await call(c,t,"runReport",{dateRanges:[{startDate:(days-1)+"daysAgo",endDate:"today"}],dimensions:d.map(dim),metrics:m.map(metric),limit:"250",orderBys:[{metric:{metricName:"sessions"},desc:true}]},transport);
 return {source:"Google Analytics / Google Ads",updatedAt:observed(),terms:rows(report,m,d).filter(r=>r.labels[0]&&r.labels[0]!=="(not set)").map(r=>({query:r.labels[0],campaign:r.labels[1],sessions:r.values[0],activeUsers:r.values[1],pageViews:r.values[2]})),thresholded:obj(report.metadata).subjectToThresholding===true};
 });
}

export async function ga4Marketing(mode:"geo"|"cost",days:7|28|90,transport:Fetcher=fetch){
 const c=config();return cached("marketing:"+c.property+":"+c.email+":"+mode+":"+days,300000,async()=>{
 const t=await token(c,transport),dateRanges=[{startDate:(days-1)+"daysAgo",endDate:"today"}];
 if(mode==="geo"){
 const d=["sessionSource"],m=["sessions","activeUsers","screenPageViews"];
 const report=await call(c,t,"runReport",{dateRanges,dimensions:d.map(dim),metrics:m.map(metric),dimensionFilter:{filter:{fieldName:"sessionSource",stringFilter:{matchType:"FULL_REGEXP",value:"(?i)(https?://)?([a-z0-9-]+[.])*(chatgpt[.]com|chat[.]openai[.]com|perplexity[.]ai|claude[.]ai|gemini[.]google[.]com|copilot[.]microsoft[.]com|grok[.]com|deepseek[.]com|poe[.]com|you[.]com)(/.*)?|(?i:chatgpt|perplexity|claude|gemini|copilot|grok|deepseek)",caseSensitive:false}}},limit:"100",orderBys:[{metric:{metricName:"sessions"},desc:true}]},transport);
 return {mode,updatedAt:observed(),rows:rows(report,m,d).map(r=>({source:r.labels[0],sessions:r.values[0],activeUsers:r.values[1],pageViews:r.values[2]})),thresholded:obj(report.metadata).subjectToThresholding===true};
 }
 const d=["sessionGoogleAdsCampaignId","sessionGoogleAdsCampaignName"],m=["advertiserAdCost","advertiserAdClicks","advertiserAdImpressions"];
 const report=await call(c,t,"runReport",{dateRanges,dimensions:d.map(dim),metrics:m.map(metric),limit:"250",orderBys:[{metric:{metricName:"advertiserAdCost"},desc:true}]},transport);
 const metadata=obj(report.metadata),restrictions=asArray(obj(metadata.schemaRestrictionResponse).activeMetricRestrictions);
 if(restrictions.length)throw new GA4Error("metric_access_restricted");
 return {mode,updatedAt:observed(),currency:typeof metadata.currencyCode==="string"?metadata.currencyCode:null,rows:rows(report,m,d).filter(r=>r.labels[0]&&r.labels[0]!=="(not set)"&&r.labels[0]!=="(other)"&&(r.values[0]>0||r.values[1]>0||r.values[2]>0)).map(r=>({id:r.labels[0],campaign:r.labels[1],cost:r.values[0],clicks:r.values[1],impressions:r.values[2],cpc:r.values[1]>0?r.values[0]/r.values[1]:null})),thresholded:metadata.subjectToThresholding===true};
 });
}

export async function ga4TrafficQuality(days:1|7|30,country:string,transport:Fetcher=fetch){
 if(country&&!/^[A-Z]{2}$/.test(country))throw new GA4Error("invalid_report_request",400);
 const c=config();return cached("quality:"+c.property+":"+c.email+":"+days+":"+country,300000,async()=>{
 const t=await token(c,transport),dateRanges=[{startDate:days===1?"today":(days-1)+"daysAgo",endDate:"today"}];
 const filter=(fieldName:string,value:string,matchType="EXACT")=>({filter:{fieldName,stringFilter:{matchType,value,caseSensitive:false}}});
 const host=filter("hostName","(www[.])?crelavo[.]com","FULL_REGEXP"),geo=country?filter("countryId",country):null;
 const excluded=(field:string)=>({notExpression:filter(field,"/admin(/.*)?","FULL_REGEXP")});
 const onlyAdmin=filter("pagePath","/admin(/.*)?","FULL_REGEXP");
 const and=(...expressions:Obj[])=>({andGroup:{expressions}});
 const m=["sessions","engagedSessions","averageSessionDuration","screenPageViews"];
 const q=async(d:string[],metrics:string[],filters:Obj[],limit=250)=>{
 const r=await call(c,t,"runReport",{dateRanges,dimensions:d.map(dim),metrics:metrics.map(metric),dimensionFilter:and(host,...(geo?[geo]:[]),...filters),limit:String(limit),orderBys:[{metric:{metricName:metrics[0]},desc:true}]},transport);
 return {rows:rows(r,metrics,d).map(x=>({keys:x.labels,values:x.values})),rowCount:Number(r.rowCount??0),thresholded:obj(r.metadata).subjectToThresholding===true,timeZone:obj(r.metadata).timeZone??null,limit};
 };
 // The zero-row country case can omit report headers. Use a successful, validated
 // page-path breakdown as a fallback; never turn an unavailable/thresholded report into zero.
 const pageTotal=async(condition:Obj)=>{
  try{
   const total=await q([],["screenPageViews"],[condition],1);
   if(total.thresholded)return {...total,rows:[]};
   if(total.rows.length===1&&total.rowCount<=1)return total;
   if(total.rows.length===0&&total.rowCount===0)return {...total,rows:[{keys:[],values:[0]}]};
  }catch{/* Retry through an independently validated page-path report. */}
  const detail=await q(["pagePath"],["screenPageViews"],[condition],1000);
  if(detail.thresholded||detail.rowCount>detail.limit||detail.rows.length!==detail.rowCount)throw new GA4Error("report_unavailable");
  return {...detail,rows:[{keys:[],values:[detail.rows.reduce((n,r)=>n+r.values[0],0)]}],rowCount:1,limit:1};
 };
 const ai=filter("sessionSource","(https?://)?([a-z0-9-]+[.])*(chatgpt[.]com|chat[.]openai[.]com|perplexity[.]ai|claude[.]ai|gemini[.]google[.]com|copilot[.]microsoft[.]com|grok[.]com|deepseek[.]com|poe[.]com|you[.]com)(/.*)?|chatgpt|perplexity|claude|gemini|copilot|grok|deepseek","FULL_REGEXP");
 const queries=[
 ["publicPages",()=>q(["pagePath"],["screenPageViews","activeUsers"],[excluded("pagePath")])],
 ["adminPages",()=>pageTotal(onlyAdmin)],
 ["publicPageTotal",()=>pageTotal(excluded("pagePath"))],
 ["countries",()=>q(["countryId","country"],m,[excluded("landingPage")])],
 ["sources",()=>q(["sessionSourceMedium"],m,[excluded("landingPage")])],
 ["landings",()=>q(["landingPage","sessionSourceMedium"],m,[excluded("landingPage")])],
 ["devices",()=>q(["deviceCategory","browser","operatingSystem"],m,[excluded("landingPage")])],
 ["ai",()=>q(["sessionSource","countryId","landingPage"],m,[excluded("landingPage"),ai])],
 ["paid",()=>q(["sessionGoogleAdsQuery","sessionGoogleAdsCampaignName","countryId"],["sessions","activeUsers"],[excluded("landingPage"),{notExpression:filter("sessionGoogleAdsQuery","(not set)")}])]
 ] as const;
 const results=await Promise.allSettled(queries.map(x=>x[1]()));
 return {updatedAt:observed(),days,country,scope:"canonical_host_admin_page_excluded",reports:Object.fromEntries(queries.map(([key],i)=>[key,results[i].status==="fulfilled"?results[i].value:null])),errors:Object.fromEntries(queries.flatMap(([key],i)=>{const r=results[i];return r.status==="rejected"?[[key,r.reason instanceof GA4Error?r.reason.code:"report_unavailable"]]:[]}))};
 });
}
