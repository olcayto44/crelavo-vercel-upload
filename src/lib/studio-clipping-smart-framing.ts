// Crop planning from verified subject bounding boxes, not a subject detector.
// All frame observations must belong to the exact decoded source.
import {z} from "zod";
const sample=z.strictObject({atMs:z.number().int().nonnegative(),left:z.number().int().nonnegative(),top:z.number().int().nonnegative(),right:z.number().int().positive(),bottom:z.number().int().positive()});
const schema=z.strictObject({sourceSha256:z.string().regex(/^[a-f0-9]{64}$/),width:z.number().int().min(16).max(3840),height:z.number().int().min(16).max(3840),durationMs:z.number().int().min(1).max(60000),samples:z.array(sample).min(2).max(1800)});
export function planSmartVerticalFraming(raw:unknown){
 const p=schema.parse(raw),fallback={mode:"blur_preserve" as const,sourceSha256:p.sourceSha256,reason:"subject_coverage_unverified",executionReady:false as const};
 if(p.width*p.height>8294400)throw Error("framing_geometry_limit");
 const k=Math.floor(Math.min(p.width/18,p.height/32)),w=18*k,h=32*k;
 if(k<1)return fallback;
 let prior=-1;
 for(const s of p.samples){if(s.atMs<=prior||s.atMs>p.durationMs||s.left>=s.right||s.top>=s.bottom||s.right>p.width||s.bottom>p.height)throw Error("framing_subject_scope");prior=s.atMs;}
 if(p.samples[0].atMs>250||p.durationMs-p.samples.at(-1)!.atMs>250||p.samples.some((s,i)=>i>0&&s.atMs-p.samples[i-1].atMs>500))return fallback;
 // Require subject plus 8% safety margin to fit at every sampled point.
 const marginX=Math.ceil(w*.08),marginY=Math.ceil(h*.08),even=(x:number)=>Math.round(x/2)*2;
 const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v));
 const points:{atMs:number;x:number;y:number}[]=[];
 for(const s of p.samples){
  if(s.right-s.left+2*marginX>w||s.bottom-s.top+2*marginY>h)return fallback;
  const x=clamp(even((s.left+s.right-w)/2),0,Math.floor((p.width-w)/2)*2),y=clamp(even((s.top+s.bottom-h)/2),0,Math.floor((p.height-h)/2)*2);
  // Verify the requested safety margin against the actual clamped crop, not only its dimensions.
  if(x+marginX>s.left||y+marginY>s.top||x+w-marginX<s.right||y+h-marginY<s.bottom)return fallback;
  points.push({atMs:s.atMs,x,y});
 }
 // Require smooth motion; fast jumps or unreliable tracking preserve the whole frame.
 if(points.some((s,i)=>i>0&&(Math.abs(s.x-points[i-1].x)>w*.5||Math.abs(s.y-points[i-1].y)>h*.5)))return fallback;
 return {mode:"tracked_crop" as const,sourceSha256:p.sourceSha256,width:w,height:h,outputWidth:720,outputHeight:1280,points,executionReady:false as const,requiresDecodedFrameReview:true};
}
