import {createHash,timingSafeEqual} from "node:crypto";
export const recoveryLanes=["stage","expired_video","image_no_charge"] as const;
export function recoveryAuthorized(auth:string|null,expectedHash:string|undefined){
 if(!expectedHash||! /^[a-f0-9]{64}$/.test(expectedHash)||!auth||!/^Bearer [a-f0-9]{64}$/.test(auth))return false;
 return timingSafeEqual(createHash("sha256").update(auth.slice(7)).digest(),Buffer.from(expectedHash,"hex"));
}
export async function runCentralRecovery(db:{rpc:(name:string,args:{p_lane:string})=>PromiseLike<{data:unknown;error:unknown}>}){
 const results=await Promise.allSettled(recoveryLanes.map(async lane=>{
  const x=await db.rpc("studio_central_recover_once",{p_lane:lane});if(x.error||!x.data||typeof x.data!=="object")throw Error("unconfirmed");
  const r=x.data as Record<string,unknown>;
  if(r.lane!==lane||typeof r.state!=="string"||! /^[a-z_]{1,64}$/.test(r.state)||!(r.processed===0||r.processed===1)||r.paidDispatch!==false)throw Error("unconfirmed");
  return {lane,state:r.state,processed:r.processed};
 }));
 return {ok:results.every(x=>x.status==="fulfilled"),paidDispatch:false as const,results:results.map((r,i)=>r.status==="fulfilled"?r.value:{lane:recoveryLanes[i],state:"unconfirmed",processed:null})};
}
