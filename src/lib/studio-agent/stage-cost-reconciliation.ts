// Production reconciliation never invokes an AI provider. PostgreSQL atomically settles only independently reviewed cost evidence.
export async function reconcileVerifiedStageOnce(db:{rpc:(name:string)=>PromiseLike<{data:unknown;error:unknown}>}){
 const r=await db.rpc("studio_stage_reconcile_next");
 if(r.error||!r.data||typeof r.data!=="object")throw Error("stage_cost_queue_unconfirmed");
 const d=r.data as {state?:unknown;processed?:unknown;paidDispatch?:unknown};
 if(Array.isArray(d)||(d.paidDispatch!==undefined&&d.paidDispatch!==false))throw Error("stage_cost_queue_unconfirmed");
 if(typeof d.state!=="string"||!["idle","ready","queued","paused_credits","reconcile_required","cost_evidence_required","denied"].includes(d.state)||!(d.processed===0||d.processed===1)||(d.state==="idle")!==(d.processed===0))throw Error("stage_cost_queue_unconfirmed");
 return {state:d.state,processed:d.processed,paidDispatch:false};
}
