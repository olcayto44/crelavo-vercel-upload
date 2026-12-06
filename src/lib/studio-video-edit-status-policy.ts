// Shared presentation policy: never infer completion, a refund or a percentage from provider state alone.
export type EditStatusPhase="queued"|"processing"|"verification"|"review"|"ready"|"refunded"|"cancelled";
export function videoEditStatusPhase(reservation:string,provider:string|null,deliveryVerified:boolean):EditStatusPhase{
 if(reservation==="settled")return provider==="completed_review"&&deliveryVerified?"ready":"review";
 if(reservation==="refunded")return "refunded";
 if(reservation==="cancelled")return "cancelled";
 if(reservation!=="reserved")return "review";
 if(provider===null)return "queued";
 if(provider==="submitted"||provider==="processing")return "processing";
 if(provider==="completed_review"||provider==="failed_review")return "verification";
 return "review";
}
export function shouldRefreshVideoEditStatus(phase:EditStatusPhase){
 return phase==="queued"||phase==="processing"||phase==="verification";
}
// Backoff for read-only status retrieval. This never authorizes a new production.
export function nextVideoEditStatusDelay(failures:number){
 if(!Number.isSafeInteger(failures)||failures<0)throw Error("Invalid status retry counter");
 return Math.min(60000,10000*2**Math.min(failures,3));
}
