import {z} from "zod";
const n=z.number().finite();
export const subjectTrackSchema=z.strictObject({width:z.number().int().min(16).max(3840),height:z.number().int().min(16).max(3840),start:n.nonnegative(),end:n.positive(),points:z.array(z.strictObject({at:n,x:n.min(0).max(1),y:n.min(0).max(1)})).min(2).max(122)});
export function checkCloudSubjectTrack(raw:unknown,start:number,end:number,ratio:string,a:{rotation?:number;flipX?:boolean;flipY?:boolean;zoom?:number;cropLeft?:number;cropRight?:number;cropTop?:number;cropBottom?:number;panX?:number;panY?:number}){
 if(raw==null)return undefined;
 const t=subjectTrackSchema.parse(raw);
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||ratio!=="9:16"||t.width*t.height>8294400||t.end-t.start<.5||t.end-t.start>30.01||start<t.start-.001||end>t.end+.001||a.rotation||a.flipX||a.flipY||(a.zoom??1)!==1||[a.cropLeft,a.cropRight,a.cropTop,a.cropBottom,a.panX,a.panY].some(Boolean)||Math.abs(t.points[0].at-t.start)>.05||Math.abs(t.points.at(-1)!.at-t.end)>.05||t.points.some((p,i)=>p.at<t.start-.001||p.at>t.end+.001||i>0&&(p.at<=t.points[i-1].at||p.at-t.points[i-1].at>.26)))throw Error("Tracked crop conflicts with clip trim, ratio or transforms.");
 const k=Math.floor(Math.min(t.width/18,t.height/32)),cw=k*18,ch=k*32;
 if(k<1||t.points.some(p=>{const x=p.x*t.width,y=p.y*t.height,l=Math.max(0,Math.min(t.width-cw,x-cw/2)),top=Math.max(0,Math.min(t.height-ch,y-ch/2));return x-t.width*5/160<l||x+t.width*5/160>l+cw||y-t.height*5/90<top||y+t.height*5/90>top+ch;}))throw Error("Tracked crop coverage is uncertain.");
 return t;
}
