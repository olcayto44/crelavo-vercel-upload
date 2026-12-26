// Owner pilot only. Provider list-price estimates are not invoices, wallet charges or live tariffs.
const valid=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0&&v<=100000000000;
export function spacePilotEvidence(image:unknown,review:unknown,geometry:unknown){
 const generationMicroUsd=valid(image)?image:null,reviewMicroUsd=valid(review)?review:null;
 return {generationMicroUsd,reviewMicroUsd,totalMicroUsd:generationMicroUsd!==null&&reviewMicroUsd!==null?generationMicroUsd+reviewMicroUsd:null,geometry:geometry===true?"approved" as const:geometry===false?"rejected" as const:"unverified" as const,verified:false as const};
}
export type SpacePilotEvidence=ReturnType<typeof spacePilotEvidence>;
export function pilotEvidenceHeaders(e:SpacePilotEvidence):Record<string,string>{
 return {"X-Space-Pilot-Generation-Micro-USD":e.generationMicroUsd===null?"unknown":String(e.generationMicroUsd),"X-Space-Pilot-Review-Micro-USD":e.reviewMicroUsd===null?"unknown":String(e.reviewMicroUsd),"X-Space-Pilot-Geometry":e.geometry};
}
export function parsePilotEvidence(headers:Headers):SpacePilotEvidence|null{
 const g=headers.get("X-Space-Pilot-Generation-Micro-USD"),r=headers.get("X-Space-Pilot-Review-Micro-USD"),q=headers.get("X-Space-Pilot-Geometry");
 if(g===null||r===null||q===null)return null;
 const parse=(v:string)=>/^\d+$/.test(v)?Number(v):null;
 return spacePilotEvidence(parse(g),parse(r),q==="approved"?true:q==="rejected"?false:null);
}
