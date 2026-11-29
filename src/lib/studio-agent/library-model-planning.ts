import {z} from "zod";
import {createHash} from "node:crypto";
import {magiStudioPayload,MagiStudioDraft,magiRatios,type VerifiedMagiAsset} from "./poyo-magi-full-contract";
export const libraryModels=["magi-2","seedance-2.5-flash","seedance-2.5"] as const;
export const libraryModelSchema=z.enum(libraryModels);
const uuid=z.string().uuid(),description=z.string().max(1500);
export const LibraryScene=z.strictObject({
 model:libraryModelSchema,prompt:z.string().trim().min(1).max(15000),duration:z.number().int().min(4).max(30),
 aspect:z.enum(magiRatios),generateAudio:z.boolean(),seed:z.number().int().min(0).max(2147483647).optional(),
 resolution:z.enum(["480p","720p","1080p"]).optional(),mode:z.enum(["references","frames"]).default("references"),
 frames:z.array(uuid).min(1).max(2).optional()
});
export type LibraryReference={id:string;owner:string;kind:"image"|"video"|"audio";mime:string;durationMs:number|null;bytes:number;sha256:string;status:string;identityKind:string;faceAllowed:boolean;voiceAllowed:boolean};
export type LibraryProfile={id:string;version:number;kind:string;name:string;description:string;attributes:Record<string,string>;mediaIds:string[]};
const rules={
 "magi-2":{res:["1080p"],images:10,videos:5,audio:5,seed:true,source:"https://poyo.ai/hub/magi-2-api"},
 "seedance-2.5-flash":{res:["480p","720p"],images:10,videos:5,audio:5,seed:false,source:"https://poyo.ai/hub/seedance-2-5-flash-api-guide"},
 "seedance-2.5":{res:["480p","720p","1080p"],images:10,videos:5,audio:5,seed:false,source:"https://poyo.ai/hub/seedance-2-5-flash-api-vs-seedance-2-5"}
} as const;
// Standard Seedance supports higher reference counts, but shared library currently caps all models at 10/5/5.
// Exact model only; no fallback or paid submission.
export function compileLibraryScene(owner:string,raw:unknown,profiles:readonly LibraryProfile[],media:readonly LibraryReference[]){
 uuid.parse(owner);const s=LibraryScene.parse(raw),rule=rules[s.model];
 if(profiles.length<1||profiles.length>20)throw Error("collection_profile_limit");
 if(s.seed!==undefined&&!rule.seed)throw Error("model_seed_unsupported");
 const resolution=s.resolution??(s.model==="seedance-2.5-flash"?"720p":"1080p");
 if(!(rule.res as readonly string[]).includes(resolution))throw Error("model_resolution_unsupported");
 const ids=[...new Set(profiles.flatMap(p=>p.mediaIds))],selected=ids.map(id=>{
  const rows=media.filter(m=>m.id===id&&m.owner===owner);
  if(rows.length!==1)throw Error("reference_owner");
  const m=rows[0];uuid.parse(m.id);
  if(m.status!=="verified"||!(/^[0-9a-f]{64}$/.test(m.sha256)))throw Error("permission_review_required");
  if(!["self","authorized_person","original_or_licensed"].includes(m.identityKind))throw Error("permission_scope");
  // Video can contain both likeness and speech. Require both scopes for real-person video.
  if(m.identityKind!=="original_or_licensed"&&((m.kind==="image"&&!m.faceAllowed)||(m.kind==="audio"&&!m.voiceAllowed)||(m.kind==="video"&&(!m.faceAllowed||!m.voiceAllowed))))throw Error("permission_scope");
  if(!Number.isSafeInteger(m.bytes)||m.bytes<32||m.bytes>(m.kind==="image"?29999999:m.kind==="audio"?14999999:50000000))throw Error("reference_bytes");
  if(!({image:["image/jpeg","image/png","image/webp"],video:["video/mp4","video/quicktime"],audio:["audio/mpeg","audio/wav"]}[m.kind]).includes(m.mime))throw Error("reference_mime");
  if(m.kind!=="image"&&(!Number.isInteger(m.durationMs)||m.durationMs!<2000||m.durationMs!>30000))throw Error("reference_duration");
  return m;
 });
 const images=selected.filter(m=>m.kind==="image").map(m=>m.id),videos=selected.filter(m=>m.kind==="video").map(m=>m.id),audio=selected.filter(m=>m.kind==="audio").map(m=>m.id);
 const vd=selected.filter(m=>m.kind==="video").reduce((n,m)=>n+m.durationMs!,0),ad=selected.filter(m=>m.kind==="audio").reduce((n,m)=>n+m.durationMs!,0);
 if(images.length>rule.images||videos.length>rule.videos||audio.length>rule.audio||vd>30000||ad>30000)throw Error("reference_limit");
 if(!s.generateAudio&&audio.length)throw Error("reference_audio_disabled");
 if(s.model!=="magi-2"&&audio.length&&!images.length&&!videos.length)throw Error("model_audio_needs_visual");
 if(s.mode==="frames"&&(!s.frames||s.frames.some(id=>!images.includes(id))||new Set(s.frames).size!==s.frames.length||videos.length||audio.length||images.length!==s.frames.length))throw Error("frame_reference_conflict");
 if(s.mode!=="frames"&&s.frames)throw Error("frame_reference_conflict");
 const lines=[s.prompt];
 for(const p of profiles){
  const refs=p.mediaIds.flatMap(id=>images.includes(id)?["@Image"+(images.indexOf(id)+1)]:videos.includes(id)?["@Video"+(videos.indexOf(id)+1)]:audio.includes(id)?["@Audio"+(audio.indexOf(id)+1)]:[]);
  lines.push(p.kind+": "+p.name+" (V"+p.version+"). "+p.description+". "+Object.entries(p.attributes).map(([k,v])=>k+": "+v).join("; ")+(refs.length?". Reference positions: "+refs.join(", "):""));
 }
 const base={prompt:lines.join("\n\n"),duration:s.duration,generateAudio:s.generateAudio,...(s.seed===undefined?{}:{seed:s.seed})};
 const draft=MagiStudioDraft.parse(s.mode==="frames"?{...base,mode:"frames",aspect:"auto",frames:s.frames}:ids.length?{...base,mode:"references",aspect:s.aspect,images,videos,audio}:{...base,mode:"text",aspect:s.aspect});
 // Seedance with video input has a different billed duration and rate; only an estimate is shown.
 const rates=s.model==="seedance-2.5-flash"?(resolution==="480p"?[92500,57500]:[205000,127500]):resolution==="480p"?[140000,85000]:resolution==="720p"?[315000,190000]:[570000,342500];
 // PoYo Seedance billing floors each reference video duration individually.
 const billedSeconds=s.duration+selected.filter(m=>m.kind==="video").reduce((n,m)=>n+Math.floor(m.durationMs!/1000),0);
 const providerMicroUSD=s.model==="magi-2"?s.duration*80000:videos.length?billedSeconds*rates[1]:s.duration*rates[0];
 const hash=createHash("sha256").update(JSON.stringify({owner,model:s.model,resolution,profiles,media:selected.map(m=>({id:m.id,sha256:m.sha256,status:m.status,faceAllowed:m.faceAllowed,voiceAllowed:m.voiceAllowed})),draft})).digest("hex");
 return {model:s.model,resolution,draft,hash,providerMicroUSD,providerCredits:providerMicroUSD/5000,referenceCounts:{images:images.length,videos:videos.length,audio:audio.length},providerSource:rule.source,dispatchEnabled:false as const,customerTariffApproved:false as const};
}
export function buildLibraryProviderPayload(plan:ReturnType<typeof compileLibraryScene>,owner:string,signed:readonly VerifiedMagiAsset[],origin:string){
 const payload=magiStudioPayload(plan.draft,owner,signed,origin);
 return {model:plan.model,input:{...payload.input,resolution:plan.resolution}};
}
