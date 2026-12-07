// Bounded, local appearance tracker. This is not a semantic detector.
export type TrackPoint={at:number;x:number;y:number};
export type SubjectTrack={width:number;height:number;start:number;end:number;points:TrackPoint[]};
export const TRACK_W=160,TRACK_H=90,R=5;
const finite=(x:number)=>Number.isFinite(x);
export function extractSubjectPatch(frame:Uint8ClampedArray,x:number,y:number){
 if(frame.length!==TRACK_W*TRACK_H*4||!Number.isInteger(x)||!Number.isInteger(y)||x<R||x>=TRACK_W-R||y<R||y>=TRACK_H-R)throw Error("track_patch_scope");
 const out:number[]=[];for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){const k=((y+j)*TRACK_W+x+i)*4;out.push(frame[k],frame[k+1],frame[k+2]);}
 return out;
}
export function matchSubjectPatch(frame:Uint8ClampedArray,template:number[],x:number,y:number){
 if(frame.length!==TRACK_W*TRACK_H*4||template.length!==(2*R+1)**2*3||!Number.isInteger(x)||!Number.isInteger(y))throw Error("track_frame_scope");
 const mean=template.reduce((a,b)=>a+b,0)/template.length;
 if(template.reduce((s,v)=>s+(v-mean)**2,0)/template.length<180)throw Error("track_low_texture");
 const scores:{x:number;y:number;error:number}[]=[];
 for(let yy=Math.max(R,y-12);yy<=Math.min(TRACK_H-R-1,y+12);yy++)for(let xx=Math.max(R,x-12);xx<=Math.min(TRACK_W-R-1,x+12);xx++){
  let total=0,n=0;
  for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){const k=((yy+j)*TRACK_W+xx+i)*4;for(let c=0;c<3;c++)total+=Math.abs(frame[k+c]-template[n++]);}
  scores.push({x:xx,y:yy,error:total/template.length});
 }
 scores.sort((a,b)=>a.error-b.error);const best=scores[0],other=scores.find(q=>Math.hypot(q.x-best.x,q.y-best.y)>4);
 if(!best||best.error>24||other&&other.error-best.error<3)throw Error("track_uncertain");
 return best;
}
export function trackedCrop(track:SubjectTrack,time:number,w:number,h:number){
 if(!track||track.width!==w||track.height!==h||!finite(time)||!finite(track.start)||!finite(track.end)||track.end<=track.start||track.end-track.start>30.01||time<track.start-.05||time>track.end+.05||!Array.isArray(track.points)||track.points.length<2||track.points.length>122||w<16||h<16)return null;
 const points=track.points;
 if(Math.abs(points[0].at-track.start)>.05||Math.abs(points[points.length-1].at-track.end)>.05)return null;
 if(points.some((p,i)=>![p.at,p.x,p.y].every(finite)||p.x<0||p.x>1||p.y<0||p.y>1||(i>0&&(p.at<=points[i-1].at||p.at-points[i-1].at>.26))))return null;
 const k=Math.min(w/9,h/16),cw=9*k,ch=16*k;
 if(cw<1||ch<1)return null;
 let j=points.findIndex(p=>p.at>=time);if(j<0)j=points.length-1;const a=points[Math.max(0,j-1)],b=points[j],f=b.at===a.at?0:Math.max(0,Math.min(1,(time-a.at)/(b.at-a.at)));
 const x=(a.x+(b.x-a.x)*f)*w,y=(a.y+(b.y-a.y)*f)*h;
 const left=Math.max(0,Math.min(w-cw,x-cw/2)),top=Math.max(0,Math.min(h-ch,y-ch/2));
 // Keep the selected patch inside the vertical crop; otherwise preserve full frame.
 if(x-w*R/TRACK_W<left||x+w*R/TRACK_W>left+cw||y-h*R/TRACK_H<top||y+h*R/TRACK_H>top+ch)return null;
 return {x:left,y:top,w:cw,h:ch};
}
