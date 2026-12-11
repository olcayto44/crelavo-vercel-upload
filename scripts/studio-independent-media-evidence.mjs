// Synthetic fixture timing and visual evidence. No general automatic semantic approval.
export function speechWindow(pcm,rate=16000){
 if(!Buffer.isBuffer(pcm)||pcm.length%2||pcm.length<rate*2/2||pcm.length>rate*2*5||rate!==16000)throw Error("PILOT_PCM");
 const step=320,levels=[];
 for(let i=0;i+step*2<=pcm.length;i+=step*2){let sum=0;for(let j=0;j<step;j++){const s=pcm.readInt16LE(i+j*2)/32768;sum+=s*s;}levels.push(Math.sqrt(sum/step));}
 const peak=Math.max(...levels);if(peak<.015)return null;
 const limit=Math.max(.008,peak*.08);const active=levels.map(x=>x>=limit);
 // Require at least three consecutive active 20ms frames for an onset/offset.
 let first=-1,last=-1;for(let i=0;i+2<active.length;i++)if(active[i]&&active[i+1]&&active[i+2]){if(first<0)first=i;last=i+2;}
 return first<0?null:{start:first*.02,end:(last+1)*.02};
}
export function timingEvidence(cues,window,duration){
 const fail={decision:"manual_review",method:"local-speech-energy-window-v1",wordTimingVerified:false};
 if(!window||!Array.isArray(cues)||cues.length!==1||!Number.isFinite(duration)||duration<.5||duration>5)return fail;
 const {start,end}=cues[0];
 if(![start,end,window.start,window.end].every(Number.isFinite)||start<0||end<=start||end>duration||window.start<0||window.end<=window.start||window.end>duration)return fail;
 const startDelta=Math.abs(start-window.start),endDelta=Math.abs(end-window.end);
 return {...fail,decision:startDelta<=.25&&endDelta<=.35?"candidate":"manual_review",startDeltaMs:Math.round(startDelta*1000),endDeltaMs:Math.round(endDelta*1000)};
}
export function montage(rows){
 if(!Array.isArray(rows)||rows.length!==3||rows.some(r=>!Array.isArray(r)||r.length!==3||r.some(b=>!Buffer.isBuffer(b)||b.length!==320*180*3)))throw Error("PILOT_MONTAGE");
 const width=960,height=540,out=Buffer.alloc(width*height*3);
 rows.forEach((row,y)=>row.forEach((frame,x)=>{for(let j=0;j<180;j++)frame.copy(out,((y*180+j)*width+x*320)*3,j*960,(j+1)*960);}));
 return out;
}
