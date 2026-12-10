import {seoTarget} from "./seo-market-research";
type Obj=Record<string,unknown>;
const obj=(x:unknown):Obj=>x&&typeof x==="object"&&!Array.isArray(x)?x as Obj:{};
const nonnegative=(x:unknown)=>typeof x==="number"&&Number.isFinite(x)&&x>=0?x:null;
export function parseLegacySeoMeasurement(raw:unknown,market:string,language:string){
 const r=obj(raw),v=obj(r.result),date=v.updatedAt;
 if(!((market==="TR"&&language==="tr")||(market==="US"&&language==="en")))throw Error("legacy_scope_unsupported");
 if(r.market!==market||r.state!=="complete"||v.market!==market||v.currency!=="USD"||typeof date!=="string"||!Number.isFinite(Date.parse(date))||Date.parse(date)>Date.now()||!Array.isArray(r.keywords)||!Array.isArray(v.rows)||r.keywords.length<1||r.keywords.length>50||v.rows.length!==r.keywords.length)throw Error("legacy_unverified");
 const keys=r.keywords;if(keys.some(k=>typeof k!=="string"||!k.trim())||new Set(keys).size!==keys.length)throw Error("legacy_keywords_invalid");
 const seen=new Set<string>();
 const rows=v.rows.map(value=>{
  const x=obj(value),keyword=x.keyword;
  if(typeof keyword!=="string"||!keys.includes(keyword)||seen.has(keyword))throw Error("legacy_row_invalid");
  seen.add(keyword);
  const volume=nonnegative(x.volume),index=nonnegative(x.competitionIndex);
  return {keyword,target:seoTarget(keyword,language),monthlySearches:volume!==null&&Number.isInteger(volume)?volume:null,cpcUsd:nonnegative(x.cpc),adsCompetitionIndex:index!==null&&Number.isInteger(index)&&index<=100?index:null,adsCompetition:typeof x.competition==="string"&&["LOW","MEDIUM","HIGH"].includes(x.competition)?x.competition:null,history:[]};
 });
 return {market,keywordLanguage:language,source:"DataForSEO Google Ads search volume — historical archive",checkedAt:date,requested:keys.length,measured:rows.filter(x=>x.monthlySearches!==null).length,providerCostUsd:nonnegative(v.cost),rows:rows.sort((a,b)=>(b.monthlySearches??-1)-(a.monthlySearches??-1)),fromCache:true,legacy:true};
}
