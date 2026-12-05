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
export async function ga4History(days:1|7|30,transport:Fetcher=fetch){
 const c=config();
 return cached("history:"+c.property+":"+c.email+":"+days,300000,async()=>{
 const t=await token(c,transport);
 const totals=["totalUsers","activeUsers","sessions","screenPageViews","averageSessionDuration"];
 const daily=["activeUsers","sessions","screenPageViews"];
 const breakdown=["activeUsers","sessions","screenPageViews"];
 const dateRanges=[{startDate:days===1?"today":(days-1)+"daysAgo",endDate:"today"}];
 const query=(dimensions:string[],metrics:string[],limit:number,sort:string,ascending=false)=>({dateRanges,dimensions:dimensions.map(dim),metrics:metrics.map(metric),limit:String(limit),...(sort?{orderBys:[ascending?{dimension:{dimensionName:sort},desc:false}:{metric:{metricName:sort},desc:true}]}:{})});
 const specs=[{d:[],m:totals,q:query([],totals,1,"")},{d:["date"],m:daily,q:query(["date"],daily,30,"date",true)},{d:["pagePath"],m:["screenPageViews","activeUsers"],q:query(["pagePath"],["screenPageViews","activeUsers"],20,"screenPageViews")},{d:["country"],m:breakdown,q:query(["country"],breakdown,20,"activeUsers")},{d:["sessionSourceMedium"],m:breakdown,q:query(["sessionSourceMedium"],breakdown,20,"sessions")}];
 const [batch,devices]=await Promise.all([call(c,t,"batchRunReports",{requests:specs.map(s=>s.q)},transport),call(c,t,"runReport",query(["deviceCategory"],breakdown,10,"activeUsers"),transport)]);
 const reports=asArray(batch.reports);if(reports.length!==5)throw new GA4Error("invalid_report");
 const vals=single(obj(reports[0]),totals);
 const series=(i:number)=>rows(obj(reports[i]),specs[i].m,specs[i].d);
 const list=(r:ReturnType<typeof rows>)=>r.map(x=>({label:x.labels[0],activeUsers:x.values[0],sessions:x.values[1],pageViews:x.values[2]}));
 const md=obj(obj(reports[0]).metadata);
 return {source:"Google Analytics 4",scope:"property",updatedAt:observed(),days,timeZone:typeof md.timeZone==="string"?md.timeZone:null,totals:{totalUsers:vals[0],activeUsers:vals[1],sessions:vals[2],pageViews:vals[3],averageSessionDuration:vals[4]},daily:series(1).map(x=>({date:x.labels[0],activeUsers:x.values[0],sessions:x.values[1],pageViews:x.values[2]})),pages:series(2).map(x=>({label:x.labels[0],pageViews:x.values[0],activeUsers:x.values[1]})),countries:list(series(3)),sources:list(series(4)),devices:list(rows(devices,breakdown,["deviceCategory"])),thresholded:reports.some(x=>obj(obj(x).metadata).subjectToThresholding===true)||obj(devices.metadata).subjectToThresholding===true};
 });
}
