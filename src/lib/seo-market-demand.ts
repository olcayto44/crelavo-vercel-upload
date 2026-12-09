import {seoTarget} from "./seo-market-research";
type Obj=Record<string,unknown>;
const rec=(v:unknown):Obj=>v&&typeof v==="object"&&!Array.isArray(v)?v as Obj:{};
const safe=(v:unknown)=>typeof v==="number"&&Number.isFinite(v)&&v>=0?v:null;
const key=(v:string)=>v.trim().normalize("NFC").toLowerCase();
export function parseMarketDemand(raw:unknown,keywords:string[],language:string,expectedLocation?:string){
 const top=rec(raw);if(top.status_code!==20000||!Array.isArray(top.tasks)||top.tasks.length!==1)throw Error("provider_response_unverified");
 const task=rec(top.tasks[0]);if(task.status_code!==20000||!Array.isArray(task.result))throw Error("provider_task_unverified");
 if(expectedLocation&&rec(task.data).location_name!==expectedLocation)throw Error("provider_location_unverified");
 const map=new Map<string,Obj>();for(const item of task.result){const r=rec(item);if(typeof r.keyword!=="string")continue;const k=key(r.keyword);if(map.has(k))throw Error("duplicate_provider_keyword");map.set(k,r);}
 const rows=keywords.map(keyword=>{const r=map.get(key(keyword));const v=safe(r?.search_volume);const c=safe(r?.competition_index);
 return {keyword,target:seoTarget(keyword,language),monthlySearches:v!==null&&Number.isInteger(v)?v:null,cpcUsd:safe(r?.cpc),adsCompetitionIndex:c!==null&&c<=100?c:null,adsCompetition:typeof r?.competition==="string"&&["LOW","MEDIUM","HIGH"].includes(r.competition)?r.competition:null,history:Array.isArray(r?.monthly_searches)?r.monthly_searches.slice(0,12).flatMap(m=>{const x=rec(m),y=safe(x.year),mo=safe(x.month),sv=safe(x.search_volume);return y!==null&&Number.isInteger(y)&&y>=2000&&y<=2100&&mo!==null&&Number.isInteger(mo)&&mo>=1&&mo<=12&&sv!==null&&Number.isInteger(sv)?[{year:y,month:mo,searchVolume:sv}]:[]}):[]};});
 return {rows:rows.sort((a,b)=>(b.monthlySearches??-1)-(a.monthlySearches??-1)),measured:rows.filter(x=>x.monthlySearches!==null).length,requested:keywords.length,providerCostUsd:safe(task.cost),source:"DataForSEO Google Ads search volume",checkedAt:new Date().toISOString()};
}
