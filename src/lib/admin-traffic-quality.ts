export type QualityVisit={country:string|null;source:string|null;device:string|null;landing_path:string|null;referrer:string|null;utm_term:string|null;user_id:string|null;first_seen_at:string;last_seen_at:string;active_seconds:number|null;page_views:number|null};
export function qualityClass(v:QualityVisit,now=Date.now()){
 if(v.user_id)return "member";
 if(now-Date.parse(v.last_seen_at)<60000)return "pending";
 if(v.page_views===1&&v.active_seconds===0&&(!v.source||v.source==="direct")&&!v.referrer&&!v.utm_term)return "low_signal";
 if((v.page_views??0)>1||(v.active_seconds??0)>=20)return "engaged";
 return "unclassified";
}
export function summarizeQuality(visits:QualityVisit[],now=Date.now()){
 const summarize=(items:QualityVisit[])=>{const n=items.length,counts={member:0,pending:0,low_signal:0,engaged:0,unclassified:0};let sec=0,known=0,views=0;
 for(const v of items){counts[qualityClass(v,now)]++;if(v.active_seconds!==null){sec+=v.active_seconds;known++}views+=v.page_views??0}
 return {sessions:n,...counts,views,averageActiveSeconds:known?sec/known:null,knownActiveSeconds:known};};
 const group=(key:(v:QualityVisit)=>string)=>{const groups=new Map<string,QualityVisit[]>();for(const v of visits){const k=key(v);const x=groups.get(k);if(x)x.push(v);else groups.set(k,[v])}return [...groups].map(([label,items])=>({label,...summarize(items)})).sort((a,b)=>b.sessions-a.sessions||a.label.localeCompare(b.label))};
 return {total:summarize(visits),countries:group(v=>v.country||"Unknown"),sources:group(v=>v.source||"Unknown"),devices:group(v=>v.device||"Unknown"),landings:group(v=>v.landing_path||"Unknown").slice(0,100)};
}
