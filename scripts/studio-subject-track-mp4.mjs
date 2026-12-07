// A validated, user-reviewed local appearance track. Never interpret input as FFmpeg syntax.
export function validateMp4SubjectTrack(track,start,end,ratio,adjustments){
 if(track==null)return null;
 if(ratio!=="9:16"||typeof track!=="object"||!Number.isInteger(track.width)||!Number.isInteger(track.height)||track.width<16||track.height<16||track.width>3840||track.height>3840||track.width*track.height>8294400||!Number.isFinite(track.start)||!Number.isFinite(track.end)||track.start<0||track.end-track.start<.5||track.end-track.start>30.01||start<track.start-.001||end>track.end+.001||!Array.isArray(track.points)||track.points.length<2||track.points.length>122)throw Error("TRACK_SCOPE_INVALID");
 if(adjustments.rotation||adjustments.flipX||adjustments.flipY||adjustments.zoom!==1||Object.values(adjustments.geometry).some(v=>v!==0))throw Error("TRACK_TRANSFORMS_CONFLICT");
 const w=track.width,h=track.height,k=Math.floor(Math.min(w/18,h/32)),cw=k*18,ch=k*32;if(k<1)throw Error("TRACK_GEOMETRY_INVALID");
 const points=track.points.map((p,i)=>{
  if(!p||![p.at,p.x,p.y].every(Number.isFinite)||p.x<0||p.x>1||p.y<0||p.y>1||p.at<track.start-.001||p.at>track.end+.001||(i>0&&(p.at<=track.points[i-1].at||p.at-track.points[i-1].at>.26)))throw Error("TRACK_POINTS_INVALID");
  const x=p.x*w,y=p.y*h,left=Math.max(0,Math.min(w-cw,x-cw/2)),top=Math.max(0,Math.min(h-ch,y-ch/2));
  if(x-w*5/160<left||x+w*5/160>left+cw||y-h*5/90<top||y+h*5/90>top+ch)throw Error("TRACK_CROP_UNCERTAIN");
  return {at:p.at,x:left,y:top};
 });
 if(Math.abs(points[0].at-track.start)>.05||Math.abs(points.at(-1).at-track.end)>.05)throw Error("TRACK_COVERAGE_INVALID");
 return {width:w,height:h,cw,ch,points};
}
export function mp4SubjectCropFilter(track,start,speed){
 const n=v=>{if(!Number.isFinite(v))throw Error("TRACK_EXPRESSION_INVALID");return Number(v.toFixed(8)).toString()};
 const axis=(key,max)=>{
  const p=track.points;let expression=n(p[0][key]);
  for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i];expression+="+"+n(b[key]-a[key])+"*clip((t*"+n(speed)+"+"+n(start-a.at)+")/"+n(b.at-a.at)+",0,1)";}
  return "'2*trunc(clip("+expression+",0,"+n(max)+")/2)'";
 };
 return "crop=w="+track.cw+":h="+track.ch+":x="+axis("x",track.width-track.cw)+":y="+axis("y",track.height-track.ch);
}
