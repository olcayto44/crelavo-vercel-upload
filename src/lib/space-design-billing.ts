import {productionCreditCheck} from "./studio-agent/production-credit-policy";
export const spacePaidActions=["generate","hd","2k","4k","presentation","transition","animation"] as const;
export type SpacePaidAction=typeof spacePaidActions[number];
export function quoteSpaceAction(action:SpacePaidAction,serverTariffs:Partial<Record<SpacePaidAction,number>>,available:number){
 if(!spacePaidActions.includes(action))throw Error("Unknown action");
 const credits=serverTariffs[action]??0;
 return {action,credits,check:productionCreditCheck(credits,available),dispatchEnabled:false as const};
}
export type SpaceDeliveryProof={userId:string;jobId:string;assetId:string;action:SpacePaidAction;state:"reserved"|"captured"|"refunded";credits:number;qualityApproved:boolean;storagePath:string};
export function canDeliverSpaceAsset(proof:SpaceDeliveryProof,userId:string,jobId:string,assetId:string){
 const safe=(v:string)=>/^[a-zA-Z0-9_-]{1,128}$/.test(v);
 return [userId,jobId,assetId].every(safe)&&proof.userId===userId&&proof.jobId===jobId&&proof.assetId===assetId&&spacePaidActions.includes(proof.action)&&proof.state==="captured"&&Number.isSafeInteger(proof.credits)&&proof.credits>0&&proof.qualityApproved===true&&proof.storagePath==="space-design/"+userId+"/"+jobId+"/"+assetId;
}
// Only trusted server-side database evidence may be supplied to this policy.
// No reservation, capture, refund or signed URL is performed here.
