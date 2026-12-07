// Local fixed-length splitting; not AI scene detection. No source rewrite or network call.
export function fixedClipRanges(start:number,end:number,speed:number,seconds:number,slots:number){
 if(![start,end,speed,seconds,slots].every(Number.isFinite)||start<0||end<=start||speed<.25||speed>4||![15,30,60].includes(seconds)||!Number.isInteger(slots)||slots<1||slots>30)throw Error("clip_scope");
 const step=seconds*speed,count=Math.ceil((end-start)/step-1e-9);if(count<2||count>slots)throw Error("clip_count");
 const parts=Array.from({length:count},(_,i)=>({start:start+i*step,end:Math.min(end,start+(i+1)*step)}));
 if(parts.some(x=>x.end-x.start<.15))throw Error("clip_too_short");
 return parts;
}
