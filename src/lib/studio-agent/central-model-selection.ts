// A recommendation is not a paid dispatch authorization. Only compare equivalent output contracts.
export type RouteCandidate={id:string;provider:string;model:string;contract:string;accessVerified:boolean;artifactVerified:boolean;reviewedTariff:boolean;liveCustomerApproved:boolean;costCeilingMicroUSD:number|null;qualityScore:number|null;capacityVerified:boolean;availableSlots:number};
export function recommendCentralModel(input:{contract:string;budgetMicroUSD:number;minimumQuality:number;mode:"economy"|"balanced"|"quality";candidates:RouteCandidate[]}){
 if(!input.contract||!Number.isSafeInteger(input.budgetMicroUSD)||input.budgetMicroUSD<=0||!Number.isFinite(input.minimumQuality)||input.minimumQuality<0||input.minimumQuality>100)throw Error("invalid_selection");
 if(!["economy","balanced","quality"].includes(input.mode)||!Array.isArray(input.candidates)||input.candidates.length>100)throw Error("invalid_selection");
 const ids=new Set<string>();
 for(const c of input.candidates){if(typeof c.id!=="string"||!c.id.trim()||ids.has(c.id)||typeof c.provider!=="string"||!c.provider.trim()||typeof c.model!=="string"||!c.model.trim())throw Error("invalid_candidate_identity");ids.add(c.id);}
 const candidates=input.candidates.map(c=>{
 const reasons:string[]=[];
 if(c.contract!==input.contract)reasons.push("different_output_contract");
 if(c.accessVerified!==true)reasons.push("provider_access_unverified");
 if(c.artifactVerified!==true)reasons.push("quality_unverified");
 if(c.reviewedTariff!==true||c.liveCustomerApproved!==true)reasons.push("commercial_gate_closed");
 if(c.costCeilingMicroUSD===null||!Number.isSafeInteger(c.costCeilingMicroUSD)||c.costCeilingMicroUSD<=0||c.costCeilingMicroUSD>input.budgetMicroUSD)reasons.push("cost_unverified_or_over_budget");
 if(c.qualityScore===null||!Number.isFinite(c.qualityScore)||c.qualityScore<input.minimumQuality||c.qualityScore>100)reasons.push("quality_floor_unverified");
 if(c.capacityVerified!==true||!Number.isSafeInteger(c.availableSlots)||c.availableSlots<=0)reasons.push("capacity_unverified");
 return {...c,eligible:reasons.length===0,reasons};});
 const ready=candidates.filter(c=>c.eligible);
 const score=(c:RouteCandidate)=>0.5*(c.qualityScore!/100)+0.5*(1-c.costCeilingMicroUSD!/input.budgetMicroUSD);
 ready.sort((a,b)=>input.mode==="economy"?a.costCeilingMicroUSD!-b.costCeilingMicroUSD!||b.qualityScore!-a.qualityScore!||a.id.localeCompare(b.id):input.mode==="quality"?b.qualityScore!-a.qualityScore!||a.costCeilingMicroUSD!-b.costCeilingMicroUSD!||a.id.localeCompare(b.id):score(b)-score(a)||a.id.localeCompare(b.id));
 return {state:ready.length?"recommendation":"blocked",recommended:ready[0]?.id??null,candidates,dispatchEnabled:false as const,requiresApproval:true as const,automaticFallback:false as const};
}
