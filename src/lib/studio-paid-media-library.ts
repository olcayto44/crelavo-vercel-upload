// Browser-only: generated media is imported only from a settled, owner-scoped
// history entry and the existing authenticated delivery route. No provider calls.
export const paidMediaLanes=["magi","wan","runway","avatar","speech","voiceclone","music"] as const;
export type PaidMediaLane=typeof paidMediaLanes[number];
export const paidMediaSpec={
 magi:{label:"MAGI-2",kind:"video",mime:"video/mp4",ext:"mp4",bucket:"studio-video-live-private",prefix:"",history:"/api/studio/video-live-reservation",limit:50*1024*1024},
 wan:{label:"Wan 2.2 Turbo",kind:"video",mime:"video/mp4",ext:"mp4",bucket:"studio-video-live-private",prefix:"",history:"/api/studio/wan-customer",limit:50000000},
 runway:{label:"Runway Gen-4.5",kind:"video",mime:"video/mp4",ext:"mp4",bucket:"studio-video-live-private",prefix:"",history:"/api/studio/runway-customer",limit:50000000},
 avatar:{label:"HeyGen Avatar",kind:"video",mime:"video/mp4",ext:"mp4",bucket:"studio-final-private",prefix:"avatar/",history:"/api/studio/spoken-customer?kind=avatar",limit:25165824},
 speech:{label:"ElevenLabs",kind:"voice",mime:"audio/mpeg",ext:"mp3",bucket:"studio-final-private",prefix:"speech/",history:"/api/studio/spoken-customer?kind=speech",limit:12582912},
 voiceclone:{label:"HeyGen Voice",kind:"voice",mime:"audio/wav",ext:"wav",bucket:"studio-final-private",prefix:"voiceclone/",history:"/api/studio/spoken-customer?kind=voiceclone",limit:12582912},
 music:{label:"MiniMax Music",kind:"music",mime:"audio/mpeg",ext:"mp3",bucket:"studio-final-private",prefix:"music/",history:"/api/studio/music-customer",limit:12582912}
} as const;
export type PaidMediaEntry={lane:PaidMediaLane;id:string;createdAt:string;credits:number};
export const mediaUuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const sha=/^[a-f0-9]{64}$/;
const origin="https://yahegfagwxvixjnybkaw.supabase.co";
export function paidMediaDelivery(lane:PaidMediaLane,id:string){
 if(!mediaUuid.test(id))throw Error("invalid_id");
 const q=encodeURIComponent(id),s=paidMediaSpec[lane];
 if(s.bucket==="studio-video-live-private")return {path:"/api/studio/video-live-download?id="+q+"&mode=preview",method:"POST" as const};
 return {path:s.history+(s.history.includes("?")?"&":"?")+"download="+q,method:"GET" as const};
}
export function parsePaidMediaHistory(lane:PaidMediaLane,raw:unknown):PaidMediaEntry[]{
 const r=raw as {ok?:unknown;entries?:unknown};if(r?.ok!==true||!Array.isArray(r.entries)||r.entries.length>20)throw Error("history_unverified");
 return r.entries.flatMap(j=>j?.state==="settled"&&j.downloadEnabled===true&&typeof j.id==="string"&&mediaUuid.test(j.id)&&typeof j.created_at==="string"&&Number.isFinite(Date.parse(j.created_at))&&Number.isSafeInteger(j.credits)&&j.credits>0?[{lane,id:j.id,createdAt:j.created_at,credits:j.credits}]:[]);
}
export function verifiedPaidMediaProof(raw:unknown,lane:PaidMediaLane,owner:string,id:string){
 const r=raw as {ok?:unknown;id?:unknown;sha256?:unknown;byteLength?:unknown;url?:unknown;mode?:unknown;ext?:unknown};
 const s=paidMediaSpec[lane];
 if(r?.ok!==true||r.id!==id||!mediaUuid.test(owner)||!mediaUuid.test(id)||typeof r.sha256!=="string"||!sha.test(r.sha256)||typeof r.byteLength!=="number"||!Number.isSafeInteger(r.byteLength)||r.byteLength<1024||r.byteLength>s.limit||typeof r.url!=="string")throw Error("proof_unverified");
 const u=new URL(r.url),expected="/storage/v1/object/sign/"+s.bucket+"/"+s.prefix+owner+"/"+id+"/"+r.sha256+"."+s.ext;
 if(u.origin!==origin||u.pathname!==expected||u.username||u.password||u.hash||!u.searchParams.get("token")||u.searchParams.getAll("token").length!==1||Array.from(u.searchParams.keys()).some(k=>k!=="token"&&k!=="download")||s.bucket==="studio-video-live-private"&&(r.mode!=="preview"||u.searchParams.has("download"))||r.ext!==undefined&&r.ext!==s.ext)throw Error("proof_scope");
 return {url:u.href,sha256:r.sha256,byteLength:r.byteLength,mime:s.mime,ext:s.ext};
}
export async function readVerifiedPaidMedia(response:Response,p:ReturnType<typeof verifiedPaidMediaProof>,signal:AbortSignal){
 if(!response.ok||response.headers.get("content-type")?.split(";")[0]!==p.mime||!response.body)throw Error("media_unverified");
 const reader=response.body.getReader(),parts:Uint8Array<ArrayBuffer>[]=[];let n=0;
 try{for(;;){if(signal.aborted)throw Error("import_aborted");const part=await reader.read();if(part.done)break;n+=part.value.byteLength;if(n>p.byteLength)throw Error("media_length");parts.push(new Uint8Array(part.value));}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
 if(n!==p.byteLength||signal.aborted)throw Error("media_length");
 const blob=new Blob(parts,{type:p.mime}),digest=await crypto.subtle.digest("SHA-256",await blob.arrayBuffer());
 if(Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("")!==p.sha256||signal.aborted)throw Error("media_digest");
 return blob;
}
