// Coarse local frame-change suggestions, not semantic AI or exact scene boundaries.
export function frameChangeScore(a:Uint8ClampedArray,b:Uint8ClampedArray){
 if(a.length!==b.length||a.length<4||a.length%4!==0||a.length>64*36*4)throw Error("frame_scope");
 let diff=0;for(let i=0;i<a.length;i+=4)diff+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
 return diff/((a.length/4)*3*255);
}
export function localSceneSampleTimes(start:number,end:number){
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end-start<3||end-start>240)throw Error("scene_duration_scope");
 const count=Math.min(120,Math.ceil((end-start)/2));return Array.from({length:count},(_,i)=>start+(end-start)*i/count);
}
export function suggestLocalCuts(start:number,end:number,samples:readonly {time:number;score:number}[]){
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end-start<3||end-start>240||samples.length>120)throw Error("scene_scope");
 let last=start-1;for(const s of samples){if(!Number.isFinite(s.time)||!Number.isFinite(s.score)||s.time<start||s.time>=end||s.time<=last||s.score<0||s.score>1)throw Error("sample_scope");last=s.time;}
 const result:{time:number;score:number}[]=[];for(const s of [...samples].sort((a,b)=>b.score-a.score)){if(s.score<.22||s.time-start<1||end-s.time<1||result.some(x=>Math.abs(x.time-s.time)<3))continue;result.push(s);if(result.length===10)break;}return result.sort((a,b)=>a.time-b.time);
}

// Sample slightly after each nominal timestamp to avoid previous-frame selection at
// exact codec timestamp boundaries. Never seek beyond the selected section or source.
export function sceneDecodeTime(time:number,end:number,duration:number){
 if(![time,end,duration].every(Number.isFinite)||time<0||time>=end||time>=duration)throw Error("scene_decode_scope");
 return time+Math.min(.12,(Math.min(end,duration)-time)/2);
}
