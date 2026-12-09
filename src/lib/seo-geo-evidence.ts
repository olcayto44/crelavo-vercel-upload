export const geoEngines=["ChatGPT Search","Google AI Overviews","Google AI Mode","Gemini","Perplexity","Copilot","Bing","Baidu"] as const;
export const geoOutcomes=["cited","mentioned","not_seen","unavailable"] as const;
export type GeoObservation={engine:typeof geoEngines[number];market:string;language:string;prompt:string;observedAt:string;outcome:typeof geoOutcomes[number];citation:string;evidence:string;notes:string};
export function validGeoObservation(v:GeoObservation){
 if(!geoEngines.includes(v.engine)||!geoOutcomes.includes(v.outcome)||!v.market||!v.language||!v.prompt.trim()||v.prompt.length>500||!Number.isFinite(Date.parse(v.observedAt))||!v.notes.trim()||v.notes.length>1000)return false;
 if(v.outcome!=="unavailable"&&!v.evidence.trim())return false;
 if(v.evidence){try{const u=new URL(v.evidence);if(u.protocol!=="https:"||u.username||u.password||v.evidence.length>2000)return false;}catch{return false;}}
 if(v.outcome==="cited"){try{const u=new URL(v.citation);if(u.protocol!=="https:"||u.username||u.password||!["crelavo.com","www.crelavo.com"].includes(u.hostname)||v.citation.length>2000)return false;}catch{return false;}}
 else if(v.citation)return false;
 return true;
}
function cell(v:string){let s=v;if(/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
export function geoEvidenceCsv(rows:GeoObservation[]){if(rows.some(v=>!validGeoObservation(v)))throw Error("Invalid observation");return ["engine,market,language,prompt,observed_at_utc,outcome,crelavo_citation,evidence_url,notes",...rows.map(v=>[v.engine,v.market,v.language,v.prompt,v.observedAt,v.outcome,v.citation,v.evidence,v.notes].map(cell).join(","))].join("\r\n")+"\r\n";}
