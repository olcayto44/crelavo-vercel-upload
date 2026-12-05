// Shared immutable quote identities. Do not include available allowance: a held job already reserved its own allowance.
import {createHash} from "node:crypto";
const hash=(v:unknown)=>createHash("sha256").update(JSON.stringify(v)).digest("hex");
export function businessVideoPlanIdentity(term:string,index:number,central:string,cap:number,evidence:string,cost:number){
 return hash({version:"business-video-v1",term,index,central,cap,evidence,cost});
}
export function businessImagePeriodIdentity(base:string,term:string,period:number,cap:number|null){
 return hash({version:"business-image-period-v1",base,term,period,cap});
}
