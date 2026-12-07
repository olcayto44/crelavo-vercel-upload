// Isolated result library: no provider dispatch, wallet mutations or general-purpose storage signer.
import {z} from "zod";
const uuid=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/);
export const resultMime=z.enum(["video/mp4","video/webm","text/plain"]);
export const resultMeta=z.strictObject({id:z.string().regex(/^[a-z0-9-]{1,80}$/),label:z.string().min(1).max(100),bucket:z.enum(["studio-private","studio-video-edit-results"]),objectPath:z.string().max(400),sha256:sha,bytes:z.number().int().positive().max(104857600),mime:resultMime,durationMs:z.number().int().positive().max(7200000),pairId:z.string().regex(/^[a-z0-9-]{1,80}$/).nullable(),reviewRequired:z.boolean()});
export type ResultMeta=z.infer<typeof resultMeta>;
export const isolatedResultOrigin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
export function validateResultMeta(raw:unknown,owner:string,project:string){
 uuid.parse(owner);uuid.parse(project);const d=resultMeta.parse(raw);
 const prefix=owner+"/"+project+"/",suffix=d.objectPath.slice(prefix.length);
 if(!d.objectPath.startsWith(prefix)||!suffix||!suffix.split("/").every(p=>/^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/.test(p)&&p!==".."&&p!==".")||
 !d.objectPath.endsWith(d.mime==="video/mp4"?".mp4":d.mime==="video/webm"?".webm":".srt")||d.mime==="text/plain"&&d.bytes>250000)throw Error("result_scope_invalid");
 return d;
}
export function checkedResultUrl(raw:unknown,owner:string,project:string,url:string){
 const d=validateResultMeta(raw,owner,project),u=new URL(url);
 if(u.origin!==isolatedResultOrigin||u.username||u.password||u.hash||u.pathname!=="/storage/v1/object/sign/"+d.bucket+"/"+d.objectPath||[...u.searchParams.keys()].length!==1||!u.searchParams.get("token"))throw Error("result_url_scope");
 return u;
}
export function parseVerifiedResultSrt(raw:string,durationMs:number){
 if(typeof raw!=="string"||new TextEncoder().encode(raw).byteLength>250000||!Number.isSafeInteger(durationMs)||durationMs<1||durationMs>7200000)throw Error("subtitle_scope");
 const blocks=raw.replace(/\r\n/g,"\n").trim().split(/\n\n+/);if(!blocks.length||blocks.length>500)throw Error("subtitle_count");
 let prior=0;return blocks.map((block,i)=>{
  const [index,t,...lines]=block.split("\n"),m=t?.match(/^(\d{2}):(\d{2}):(\d{2}),(\d{3}) --> (\d{2}):(\d{2}):(\d{2}),(\d{3})$/);
  if(index!==String(i+1)||!m)throw Error("subtitle_format");
  const at=(j:number)=>{if(Number(m[j+1])>=60||Number(m[j+2])>=60)throw Error("subtitle_clock");return Number(m[j])*3600000+Number(m[j+1])*60000+Number(m[j+2])*1000+Number(m[j+3])};
  const start=at(1),end=at(5),text=lines.join(" ").trim();
  if(start<prior||end<=start||end>durationMs||!text||text.length>500||/[\u0000\r\n<>]/.test(text))throw Error("subtitle_timing");
  prior=end;return {start:start/1000,end:end/1000,text};
 });
}
