// Deterministic motion/cut analysis, not semantic "best moment" recognition.
// The probe must run against a verified local file; never pass a remote URL here.
export const sceneProbeFilter="scale=160:-2,select='gt(scene,0.30)',showinfo";
export function parseClipProbe(stderr:string){
 const m=stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/i);
 const duration=m?Number(m[1])*3600+Number(m[2])*60+Number(m[3]):0;
 if(!Number.isFinite(duration)||duration<.25||duration>7200)throw Error("clip_source_duration_unverified");
 const candidates=[...new Set(stderr.split("\n").filter(x=>x.includes("showinfo")).flatMap(x=>Array.from(x.matchAll(/pts_time:([0-9]+(?:\.[0-9]+)?)/g),v=>Number(v[1]))).filter(x=>Number.isFinite(x)&&x>0&&x<duration))].sort((a,b)=>a-b);
 return {duration,candidates};
}
export function planClipWindows(duration:number,requested:number,target:number,candidates:readonly number[]){
 if(!Number.isFinite(duration)||duration<.25||duration>7200||!Number.isInteger(requested)||requested<1||requested>10||!Number.isFinite(target)||target<=0)throw Error("clip_plan_invalid");
 // Never invent duration or duplicate full-source clips to satisfy a requested count.
 const length=Math.min(duration,Math.max(4.5,Math.min(12,target/requested)));
 const count=Math.min(requested,Math.max(1,Math.floor(duration/length)));
 const usable=[...new Set(candidates.filter(t=>Number.isFinite(t)&&t>0&&t<duration))].sort((a,b)=>a-b);
 const proposed=[...usable.map(t=>({timestamp:t,selection:"scene_change" as const})),...Array.from({length:count},(_,i)=>({timestamp:(i+.5)*duration/count,selection:"even_spacing" as const}))];
 const result:Array<{start:number;duration:number;timestamp:number;selection:"scene_change"|"even_spacing"}>=[];
 for(const item of proposed){
  const start=Math.max(0,Math.min(duration-length,item.timestamp-length/2)),end=start+length;
  if(result.some(x=>Math.max(0,Math.min(end,x.start+x.duration)-Math.max(start,x.start))>length*.2))continue;
  result.push({start,duration:Math.min(length,duration-start),timestamp:item.timestamp,selection:item.selection});
  if(result.length===count)break;
 }
 return result.sort((a,b)=>a.start-b.start);
}

// Explicit Shorts framing: preserve all foreground pixels, fill the vertical
// canvas with a blurred copy. This is not face tracking or semantic cropping.
export function clippingVerticalRequested(value:unknown){return typeof value==="string"&&["9:16","9x16","vertical","vertical_9_16"].includes(value.trim().toLowerCase());}
export const clippingVerticalFilter="[0:v]split=2[bg][fg];[bg]scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,boxblur=20:2[back];[fg]scale=720:1280:force_original_aspect_ratio=decrease:force_divisible_by=2[front];[back][front]overlay=(W-w)/2:(H-h)/2,setsar=1[out]";
export function clippingVideoArgs(vertical:boolean){return vertical?["-filter_complex_threads","1","-filter_complex",clippingVerticalFilter,"-map","[out]","-map","0:a?"]:["-map","0:v:0","-map","0:a?"];}
