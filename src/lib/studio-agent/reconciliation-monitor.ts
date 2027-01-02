// Owner-only, read-only evidence. Never infer payment proof from state labels.
const initialMetrics=[
 {id:"whop_pending",label:"Whop — kullanıcı eşleşmesi bekleyen",table:"payment_fulfillments",column:"status",value:"pending_user"},
 {id:"whop_fulfilled",label:"Whop — tamamlandı olarak kaydedilen",table:"payment_fulfillments",column:"status",value:"fulfilled"},
 {id:"whop_reversed",label:"Whop — ters işlem olarak kaydedilen",table:"payment_fulfillments",column:"status",value:"reversed"},
 {id:"website_reserved",label:"Website — rezervasyon açık",table:"website_credit_reservations",column:"state",value:"reserved"},
 {id:"website_review",label:"Website — mutabakat gerekli",table:"website_credit_reservations",column:"state",value:"reconcile_required"},
 {id:"website_settled",label:"Website — tahsilat tamamlandı",table:"website_credit_reservations",column:"state",value:"settled"},
 {id:"website_released",label:"Website — rezervasyon serbest",table:"website_credit_reservations",column:"state",value:"released"},
] as const;

type Metric={id:string;label:string;table:string;column:string;values:readonly string[];group:string;kind:string};
const conventional={open:["reserved","claimed","submitted"],review:["reconcile_required"],settled:["settled"],closed:["cancelled"]};
const lanes=[
 {id:"image",label:"Görsel",table:"studio_image_operations",states:{open:["reserved","claimed"],review:["artifact_cost_pending","reconcile_required"],settled:["settled"],closed:["released"]}},
 {id:"video",label:"MAGI-2 video",table:"studio_video_live_reservations",states:{...conventional,open:["reserved"]}},
 {id:"edit",label:"Video düzenleme",table:"studio_video_edit_reservations",states:{open:["reserved"],review:["reconcile_required"],settled:["settled"],closed:["cancelled","refunded"]}},
 {id:"runway",label:"Runway",table:"studio_runway_customer_jobs",states:conventional},
 {id:"wan",label:"Wan",table:"studio_wan_customer_jobs",states:conventional},
 {id:"flux",label:"FLUX",table:"studio_flux_customer_jobs",states:conventional},
 {id:"avatar",label:"Avatar",table:"studio_avatar_customer_jobs",states:conventional},
 {id:"speech",label:"Seslendirme",table:"studio_speech_customer_jobs",states:conventional},
 {id:"voiceclone",label:"Ses klonlama",table:"studio_voiceclone_customer_jobs",states:conventional},
 {id:"music",label:"Müzik",table:"studio_music_customer_jobs",states:conventional},
 {id:"influencer",label:"Influencer",table:"studio_influencer_jobs",states:{...conventional,review:["review"]}},
 {id:"bundle",label:"Teslimat paketi",table:"studio_bundle_customer_jobs",states:{...conventional,open:["reserved"],review:[]}},
 {id:"stage",label:"Çok aşamalı üretim",table:"studio_stage_jobs",states:{open:["queued","running","paused_credits"],review:["reconcile_required","failed"],settled:["ready"],closed:["cancelled"]}},
];
const stateLabels:Record<string,string>={open:"Açık / bekleyen",review:"İnceleme gerekli",settled:"Tamamlandı / hazır",closed:"İptal / serbest"};
export const reconciliationMetrics:Metric[]=[
 ...initialMetrics.map(m=>({id:m.id,label:m.label,table:m.table,column:m.column,values:[m.value],group:"payment",kind:m.id})),
 ...lanes.flatMap(lane=>Object.entries(lane.states).filter(([,states])=>states.length>0).map(([kind,values])=>({id:lane.id+"_"+kind,label:lane.label+" — "+stateLabels[kind],table:lane.table,column:"state",values,group:lane.id,kind}))),
];
export const reconciliationLanes=lanes.map(({id,label})=>({id,label}));
type CountResult={count:number|null;error:unknown};
export function isOwnerMonitorAllowed(sessionEmail:unknown,ownerEmail:unknown){
 return typeof sessionEmail==="string"&&typeof ownerEmail==="string"&&ownerEmail.trim().includes("@")&&sessionEmail.trim().toLowerCase()===ownerEmail.trim().toLowerCase();
}
export async function readReconciliationMetrics(read:(metric:Metric)=>Promise<CountResult>){
 // At most eight in flight: one unavailable table must never hide healthy lanes.
 const result=[] as Array<Metric&({state:"observed";count:number}|{state:"unavailable";count:null})>;
 for(let i=0;i<reconciliationMetrics.length;i+=8){
  result.push(...await Promise.all(reconciliationMetrics.slice(i,i+8).map(async metric=>{
   try{
    const r=await read(metric);
    if(!r.error&&typeof r.count==="number"&&Number.isSafeInteger(r.count)&&r.count>=0)return {...metric,state:"observed" as const,count:r.count};
   }catch{/* No database diagnostic or credentials in the UI. */}
   return {...metric,state:"unavailable" as const,count:null};
  })));
 }
 return result;
}
const costFields=["recorded_attempts","cost_evidence_count","unconfirmed_cost_count","verified_settlement_count","usage_micro_usd","invoice_micro_usd","estimated_micro_usd"] as const;
type CostField=typeof costFields[number];
type CostRow={lane:string;provider:string;operation:string}&Record<CostField,number|null>;
function safeInteger(value:unknown):number|null{
 if(value===null||value===undefined)return null;
 const parsed=typeof value==="number"?value:typeof value==="string"&&/^\d+$/.test(value)?Number(value):NaN;
 if(!Number.isSafeInteger(parsed)||parsed<0)throw Error("invalid_cost_evidence");
 return parsed;
}
export function parseProviderCostRows(raw:unknown):{state:"observed";rows:CostRow[]}|{state:"unavailable";rows:[]}{
 // A bounded response is either complete and validated, or marked unavailable.
 if(!Array.isArray(raw)||raw.length>200)return {state:"unavailable",rows:[]};
 try{
  const rows=raw.map(r=>{
   if(!r||typeof r!=="object")throw Error("invalid_cost_row");
   const x=r as Record<string,unknown>;
   for(const field of ["lane","provider","operation"])if(typeof x[field]!=="string"||!x[field]||String(x[field]).length>160)throw Error("invalid_cost_label");
   const fields=Object.fromEntries(costFields.map(k=>[k,safeInteger(x[k])])) as Record<CostField,number|null>;
   for(const field of costFields.slice(0,4))if(fields[field]===null)throw Error("missing_count");
   return {lane:x.lane as string,provider:x.provider as string,operation:x.operation as string,...fields};
  });
  return {state:"observed",rows};
 }catch{return {state:"unavailable",rows:[]};}
}
