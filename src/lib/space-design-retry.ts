export type SpaceAttemptEvidence={attempt:number;state:"not_submitted"|"pending"|"confirmed_failed"|"quality_rejected"|"confirmed_success"|"unknown";receiptVerified:boolean;costMicroUsd:number|null};
export function decideSpaceRetry(e:SpaceAttemptEvidence,spentMicroUsd:number,nextCapMicroUsd:number,jobCapMicroUsd:number){
 const valid=[spentMicroUsd,nextCapMicroUsd,jobCapMicroUsd].every(v=>Number.isSafeInteger(v)&&v>=0)&&Number.isInteger(e.attempt)&&e.attempt>=1&&e.attempt<=2;
 if(!valid||!e.receiptVerified||e.costMicroUsd===null||!Number.isSafeInteger(e.costMicroUsd)||e.costMicroUsd<0||spentMicroUsd<e.costMicroUsd)return "reconcile" as const;
 if(e.state==="confirmed_success")return "validate_and_deliver" as const;
 if(e.state==="pending"||e.state==="unknown")return "reconcile" as const;
 if(!["not_submitted","confirmed_failed","quality_rejected"].includes(e.state))return "reconcile" as const;
 if(e.attempt<2&&nextCapMicroUsd>0&&spentMicroUsd+nextCapMicroUsd<=jobCapMicroUsd)return "retry_same_reservation" as const;
 return "verify_failure_and_release" as const;
}
// Pure policy only. Attempt count, receipt and cost must come from durable trusted worker records.
// A retry must acquire an atomic attempt claim before dispatch; never retry an ambiguous submission.
