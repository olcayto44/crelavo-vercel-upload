// Native read-only Search Console. Reuse the existing service account, never export its key.
import {createSign} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
const base="https://www.googleapis.com/webmasters/v3",tokenUrl="https://oauth2.googleapis.com/token";
export const gscMarkets=["tur","usa","sgp","chn","are","qat"] as const;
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
async function auth(){
 const raw=process.env.GA4_SERVICE_ACCOUNT_JSON?.trim();if(!raw)throw Error("GSC_CREDENTIAL_MISSING");
 let cfg;try{cfg=JSON.parse(raw);}catch{try{cfg=JSON.parse(Buffer.from(raw,"base64").toString("utf8"));}catch{throw Error("GSC_CREDENTIAL_INVALID");}}
 if(cfg.type!=="service_account"||typeof cfg.client_email!=="string"||!cfg.client_email.endsWith(".gserviceaccount.com")||typeof cfg.private_key!=="string"||cfg.token_uri!==tokenUrl)throw Error("GSC_CREDENTIAL_INVALID");
 const now=Math.floor(Date.now()/1000),head=b64({alg:"RS256",typ:"JWT"}),body=b64({iss:cfg.client_email,scope:"https://www.googleapis.com/auth/webmasters.readonly",aud:tokenUrl,iat:now,exp:now+600});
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
 const query=async(dimensions:string[],limit:number,country?:string)=>checkedGscRows(await json(base+"/sites/"+encodeURIComponent(property)+"/searchAnalytics/query",{method:"POST",headers,body:JSON.stringify({...dates,type:"web",dataState:"final",dimensions,rowLimit:limit,...(country?{dimensionFilterGroups:[{filters:[{dimension:"country",operator:"equals",expression:country}]}]}:{})})}),dimensions.length,limit);
 const [total,countries,days,...markets]=await Promise.all([query([],1),query(["country"],250),query(["date"],28),...gscMarkets.map(c=>query(["query","page"],100,c))]);
 // Each market is a top-row sample, not all queries or search volumes.
 const marketRows=Object.fromEntries(gscMarkets.map((c,i)=>[c,markets[i].filter(r=>{try{const u=new URL(r.keys[1]);return u.protocol==="https:"&&["crelavo.com","www.crelavo.com"].includes(u.hostname)&&!u.username&&!u.password;}catch{return false;}})]));
 return {state:"complete",source:"Google Search Console API (read-only)",property,...dates,checkedAt:new Date().toISOString(),total:total[0]??null,countries,days,markets:marketRows,marketRowLimit:100,coverage:"top_returned_rows_not_complete_query_inventory"};
}
export async function recordNativeGscSnapshot(){
 if(process.env.VERCEL_ENV!=="production"||!process.env.GA4_SERVICE_ACCOUNT_JSON||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!=="https://yahegfagwxvixjnybkaw.supabase.co")return;
 const db=supabaseAdmin(),day=new Date().toISOString().slice(0,10),claim=gscKey+":claim:"+day;
 const lock=await db.from("platform_configs").insert({key:claim,value:{state:"claimed",day},description:"One read-only GSC collection per UTC day"}).select("key").single();
 if(lock.error)return;
 let report;try{report=await readNativeGsc();}catch(err){const message=err instanceof Error&&/^GSC_[A-Z0-9_]+$/.test(err.message)?err.message:"GSC_UNAVAILABLE";report={state:"unavailable",source:"Google Search Console API (read-only)",checkedAt:new Date().toISOString(),reason:message};}
 const saved=await db.from("platform_configs").upsert({key:gscKey,value:report,description:"Owner-only native Search Console snapshot",updated_at:new Date().toISOString()},{onConflict:"key"});
 if(saved.error)throw Error("GSC_STORAGE");
 console.info("native_gsc_snapshot",report.state);
}
