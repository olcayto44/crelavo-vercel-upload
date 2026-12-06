// Owner-only read projection for isolated pilot journals. No private identifiers in output.
export const videoEditPilotSources=[
 {table:"studio_video_topaz_pilot",id:"topaz-enhance-fixture-1",label:"Enhance / Topaz",model:"topaz/upscale/video/precision",cap:200000},
 {table:"studio_video_special_bria_pilot",id:"bria-v3-fixture-1",label:"Arka plan / Bria V3",model:"bria/video/background-removal/v3",cap:250000},
 {table:"studio_video_void_auto_pilot",id:"void-auto-fixture-1",label:"Obje kaldırma / otomatik maske",model:"fal-ai/void-video-inpainting",cap:100000},
 {table:"studio_video_void_pilot",id:"void-mask-fixture-1",label:"Obje kaldırma / maske",model:"fal-ai/void-video-inpainting",cap:50000},
 {table:"studio_video_scribe_pilot",id:"scribe-v2-speech-fixture-1",label:"Altyazı / kısa",model:"fal-ai/elevenlabs/speech-to-text/scribe-v2",cap:8000},
 {table:"studio_video_scribe_long_pilot",id:"scribe-v2-long-fixture-1",label:"Altyazı / uzun",model:"fal-ai/elevenlabs/speech-to-text/scribe-v2",cap:16000},
 {table:"studio_video_semantic_highlight_pilot",id:"semantic-scribe-long-v1",label:"AI önemli sahne seçimi",model:"openai/gpt-4o-mini",cap:20000}
] as const;
const integer=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const obj=(x:unknown):Record<string,unknown>|null=>x&&typeof x==="object"&&!Array.isArray(x)?x as Record<string,unknown>:null;
export function summarizeVideoEditPilots(values:readonly unknown[]){
 if(values.length!==videoEditPilotSources.length)throw Error("Incomplete pilot report");
 const tasks=new Set<string>(),duplicates=new Set<string>();
 for(const raw of values){const task=obj(raw)?.task_id;if(typeof task==="string"){if(tasks.has(task))duplicates.add(task);tasks.add(task);}}
 const rows=videoEditPilotSources.map((spec,i)=>{
  const r=obj(values[i]),receipt=obj(r?.receipt);
  const scope=!!r&&r.id===spec.id&&r.model===spec.model&&r.estimated_micro_usd===spec.cap&&typeof r.state==="string";
  const verified=scope&&typeof r.task_id==="string"&&uuid.test(r.task_id)&&!duplicates.has(r.task_id)&&!!receipt&&integer(receipt.actualMicroUSD)&&typeof receipt.evidence==="string"&&/^fal-billing-event:[a-f0-9]{64}$/.test(receipt.evidence)&&["technical_review","failed_review","verified_technical"].includes(String(r.state));
  const actualMicroUSD=verified?receipt.actualMicroUSD as number:null;
  return {label:spec.label,model:spec.model,capMicroUSD:spec.cap,actualMicroUSD,overBudget:actualMicroUSD!==null&&actualMicroUSD>spec.cap,state:scope?String(r.state):"unavailable",technicalVerified:scope&&r.state==="verified_technical"&&actualMicroUSD!==null&&actualMicroUSD>0&&actualMicroUSD<=spec.cap};
 });
 return {rows,verifiedCostMicroUSD:rows.reduce((n,r)=>n+(r.actualMicroUSD??0),0),missingCostCount:rows.filter(r=>r.actualMicroUSD===null).length,scope:"isolated_pilot" as const,netRevenueMicroUSD:null,profitMicroUSD:null};
}
// Contribution is only available once allocated net revenue and all variable costs are verified.
export function verifiedVideoEditContribution(input:{netRevenueMicroUSD:number|null;providerCostMicroUSD:number|null;otherVariableCostMicroUSD:number|null;revenueVerified:boolean;costVerified:boolean}){
 const {netRevenueMicroUSD:r,providerCostMicroUSD:c,otherVariableCostMicroUSD:o}=input;
 if(!input.revenueVerified||!input.costVerified||!integer(r)||!integer(c)||!integer(o)||!Number.isSafeInteger(c+o))return null;
 const contribution=r-c-o;
 return {contributionMicroUSD:contribution,marginPercent:r===0?null:100*contribution/r};
}
