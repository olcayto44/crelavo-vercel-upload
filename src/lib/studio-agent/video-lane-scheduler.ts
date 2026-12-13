// The shared two-minute scheduler rotates the first eligible provider each slot.
// A pending or ambiguous provider operation ends only the current tick.
// Never retry or fall back to a different provider for the same request.
export const videoLanes=["magi","wan","runway","flux","music","spoken"] as const;
export type VideoLane=typeof videoLanes[number];
export type LaneResult={state:string;processed:number};
export function orderedVideoLanes(now=Date.now()):VideoLane[]{
 if(!Number.isFinite(now)||now<0)throw Error("invalid_scheduler_clock");
 const slot=Math.floor(now/120000)%videoLanes.length;
 return [...videoLanes.slice(slot),...videoLanes.slice(0,slot)];
}
export async function tickVideoLanes(run:Record<VideoLane,()=>Promise<LaneResult>>,now=Date.now()){
 const lanes:Partial<Record<VideoLane,LaneResult>>={};
 for(const lane of orderedVideoLanes(now)){
  try{
   const result=await run[lane]();
   if(!result||typeof result.state!=="string"||!Number.isInteger(result.processed)||result.processed<0||result.processed>1)throw Error("lane_result_unverified");
   lanes[lane]=result;
   if(result.processed!==0||!["idle","disabled"].includes(result.state))return {lanes,active:lane,ok:true,processed:result.processed,state:result.state};
  }catch{
   lanes[lane]={state:"unconfirmed",processed:0};
   return {lanes,active:lane,ok:false,processed:0,state:lane+"_customer_unconfirmed"};
  }
 }
 return {lanes,active:null,ok:true,processed:0,state:lanes.magi?.state??"disabled"};
}
