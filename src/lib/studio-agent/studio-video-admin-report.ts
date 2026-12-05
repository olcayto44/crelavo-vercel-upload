// Read-only reporting projection. No signed URLs, prompts, invoice references or provider credentials.
export type StudioVideoReportInput={id:string;user_id:string;pack_id:string;credits:number;duration:number;aspect:string;estimated_micro_usd:number;state:string;created_at:string};
type Attempt={reservation_id:string;user_id:string;state:string;task_id:string|null;reported_credits:number|null;updated_at:string};
type Ref={reservation_id:string;user_id:string;stage_started_at:string|null;stage_finished_at:string|null;staged_until:string|null;cleanup_started_at:string|null;cleaned_at:string|null};
type Artifact={reservation_id:string;user_id:string;task_id:string;width:number;height:number;byte_length:number};
type Cost={reservation_id:string;task_id:string;actual_micro_usd:number};
export function studioVideoReport(rows:StudioVideoReportInput[],attempts:Attempt[],refs:Ref[],artifacts:Artifact[],costs:Cost[]){
 const entries=rows.map(r=>{
  const a=attempts.find(x=>x.reservation_id===r.id&&x.user_id===r.user_id),ref=refs.find(x=>x.reservation_id===r.id&&x.user_id===r.user_id),file=artifacts.find(x=>x.reservation_id===r.id&&x.user_id===r.user_id),cost=costs.find(x=>x.reservation_id===r.id);
  const delivery=r.state==="settled"&&a?.state==="finished_review"&&!!a.task_id&&file?.task_id===a.task_id&&cost?.task_id===a.task_id&&cost.actual_micro_usd===r.estimated_micro_usd;
  const anomaly=!!file&&(!a?.task_id||file.task_id!==a.task_id)||!!cost&&(!a?.task_id||cost.task_id!==a.task_id||cost.actual_micro_usd!==r.estimated_micro_usd)||r.state==="settled"&&!delivery||!!cost&&r.state!=="settled";
  const phase=anomaly?"inconsistent":delivery?"settled":r.state==="cancelled"?"cancelled":r.state==="reconcile_required"?"review":a?.state==="submission_unknown"||a?.state==="claimed"||a?.state==="failed_review"?"review":a?.state==="finished_review"?(file?"cost_review":"artifact_review"):a?.state==="accepted"?"provider_processing":ref?.stage_started_at&&!ref.stage_finished_at?"staging_review":"held";
  return {id:r.id,pack:r.pack_id,credits:r.credits,duration:r.duration,aspect:r.aspect,createdAt:r.created_at,phase,reference:!!ref,referenceCleanup:ref?.cleaned_at?"cleaned":ref?.cleanup_started_at?"review":ref?.stage_started_at?"pending":ref?"not_staged":"none",estimateMicroUSD:r.estimated_micro_usd,actualMicroUSD:cost&&a?.task_id===cost.task_id&&cost.actual_micro_usd===r.estimated_micro_usd?cost.actual_micro_usd:null,reportedProviderCredits:a?.reported_credits??null,artifactRecorded:!!file,dimensions:file?file.width+" × "+file.height:null,delivery};
 });
 return {entries,total:entries.length,heldCredits:rows.filter(r=>r.state==="reserved"||r.state==="reconcile_required").reduce((s,r)=>s+r.credits,0),settledCredits:entries.filter(r=>r.delivery).reduce((s,r)=>s+r.credits,0),knownCostMicroUSD:entries.reduce((s,r)=>s+(r.actualMicroUSD??0),0),missingCostCount:entries.filter(r=>r.actualMicroUSD===null&&r.phase!=="cancelled").length,reviewCount:entries.filter(r=>["review","cost_review","artifact_review","staging_review","inconsistent"].includes(r.phase)).length};
}
