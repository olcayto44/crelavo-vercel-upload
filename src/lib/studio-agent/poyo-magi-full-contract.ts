import {z} from "zod";
// PoYo model page and API guide, 2026-11-28. Planning only.
// Media IDs refer to server-verified, owner-scoped assets, never arbitrary URLs.
export const magiRatios=["16:9","9:16","1:1","4:3","3:4","21:9"] as const;
export const magi2Capabilities={model:"magi-2",resolution:"1080p",fps:25,videoCodec:"h264",audioCodec:"aac",audioChannels:2,minDuration:4,maxDuration:30,maxPrompt:15000,maxSeed:2147483647,maxImages:10,maxVideos:5,maxAudio:5,maxReferenceSeconds:30,minReferenceSeconds:2,creditsPerSecond:16,microUSDPerSecond:80000,dispatchEnabled:false,source:"https://poyo.ai/hub/magi-2-api-guide"} as const;
const asset=z.string().uuid();
const base={prompt:z.string().trim().min(1).max(15000),duration:z.number().int().min(4).max(30).default(5),generateAudio:z.boolean().default(true),seed:z.number().int().min(0).max(2147483647).optional()};
export const MagiStudioDraft=z.discriminatedUnion("mode",[
 z.strictObject({...base,mode:z.literal("text"),aspect:z.enum(magiRatios).default("16:9")}),
 z.strictObject({...base,mode:z.literal("frames"),aspect:z.literal("auto").default("auto"),frames:z.array(asset).min(1).max(2)}),
 z.strictObject({...base,mode:z.literal("references"),aspect:z.enum(magiRatios).default("16:9"),images:z.array(asset).max(10).default([]),videos:z.array(asset).max(5).default([]),audio:z.array(asset).max(5).default([])}).refine(x=>x.images.length+x.videos.length+x.audio.length>0,"reference_required")
]);
export type MagiStudioDraft=z.infer<typeof MagiStudioDraft>;
export type VerifiedMagiAsset={id:string;owner:string;kind:"image"|"video"|"audio";mime:string;durationSeconds?:number;url:string};
export function magiStudioQuote(raw:unknown){
 const d=MagiStudioDraft.parse(raw);
 return {draft:d,providerCredits:d.duration*16,providerMicroUSD:d.duration*80000,customerTariffApproved:false,dispatchEnabled:false};
}
// This pure boundary is not connected to paid dispatch. Asset metadata must
// be derived from server-side decoding and ownership checks, not client input.
export function magiStudioPayload(raw:unknown,owner:string,assets:readonly VerifiedMagiAsset[],approvedMediaOrigin:string){
 const d=MagiStudioDraft.parse(raw);z.string().uuid().parse(owner);
 const origin=new URL(approvedMediaOrigin);
 if(origin.protocol!=="https:"||origin.origin!==approvedMediaOrigin||origin.username||origin.password||origin.port)throw Error("magi_media_origin");
 function resolve(ids:string[],kind:VerifiedMagiAsset["kind"]){
  if(new Set(ids).size!==ids.length)throw Error("magi_duplicate_asset");
  const rows=ids.map(id=>{const matches=assets.filter(a=>a.id===id&&a.owner===owner&&a.kind===kind);if(matches.length!==1)throw Error("magi_asset_owner_or_kind");return matches[0]});
  if(kind!=="image"){
   const durations=rows.map(a=>a.durationSeconds);
   if(durations.some(n=>typeof n!=="number"||!Number.isFinite(n)||n<2||n>30)||durations.reduce<number>((s,n)=>s+(n??0),0)>30)throw Error("magi_reference_duration");
  }
  return rows.map(a=>{
   if(kind==="image"&&!["image/jpeg","image/png","image/webp"].includes(a.mime)||kind==="audio"&&!["audio/mpeg","audio/wav"].includes(a.mime)||kind==="video"&&!["video/mp4","video/quicktime"].includes(a.mime))throw Error("magi_media_format");
   const u=new URL(a.url);if(u.origin!==origin.origin||u.username||u.password||u.hash||!u.pathname.startsWith("/storage/v1/object/sign/"))throw Error("magi_media_url");
   return u.href;
  });
 }
 const input={prompt:d.prompt,duration:d.duration,aspect_ratio:d.aspect,resolution:"1080p",generate_audio:d.generateAudio,...(d.seed===undefined?{}:{seed:d.seed})};
 if(d.mode==="text")return {model:"magi-2",input};
 if(d.mode==="frames")return {model:"magi-2",input:{...input,image_urls:resolve(d.frames,"image")}};
 return {model:"magi-2",input:{...input,...(d.images.length?{reference_image_urls:resolve(d.images,"image")}:{}) ,...(d.videos.length?{reference_video_urls:resolve(d.videos,"video")}:{}) ,...(d.audio.length?{reference_audio_urls:resolve(d.audio,"audio")}:{})}};
}
