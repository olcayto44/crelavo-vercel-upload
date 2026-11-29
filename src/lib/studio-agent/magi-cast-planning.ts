import {z} from "zod";
import {createHash} from "node:crypto";
import {MagiStudioDraft,magiStudioQuote} from "./poyo-magi-full-contract";
const uuid=z.string().uuid(),desc=z.string().trim().min(1).max(1500);
export const CharacterActorDraft=z.strictObject({
 id:uuid,name:z.string().trim().min(1).max(120),version:z.number().int().positive(),
 identity:z.enum(["self","authorized_person","fictional"]),
 appearance:desc,wardrobe:desc.optional(),voice:desc.optional(),language:z.string().trim().min(1).max(80).optional(),
 images:z.array(uuid).max(10).default([]),videos:z.array(uuid).max(5).default([]),audio:z.array(uuid).max(5).default([])
});
export type CharacterActorDraft=z.infer<typeof CharacterActorDraft>;
// This record must be loaded by the server from an owner-scoped consent store.
// A client checkbox alone cannot verify another person's permission.
export type ActorConsent={owner:string;actorId:string;version:number;purpose:"video_generation";identity:"self"|"authorized_person";status:"verified"|"revoked"|"pending";faceAllowed:boolean;voiceAllowed:boolean;assetIds:readonly string[]};
export const CastSceneDraft=z.strictObject({
 prompt:z.string().trim().min(1).max(15000),duration:z.number().int().min(4).max(30),
 aspect:z.enum(["16:9","9:16","1:1","4:3","3:4","21:9"]).default("16:9"),
 generateAudio:z.boolean().default(true),seed:z.number().int().min(0).max(2147483647).optional(),
 roles:z.array(z.strictObject({actor:uuid,role:desc,dialogue:desc.optional(),emotion:desc.optional(),motion:desc.optional()})).min(1).max(10),
 style:desc.optional(),location:desc.optional(),camera:desc.optional()
});
const unique=(a:string[])=>[...new Set(a)];
export function planMagiCastScene(owner:string,raw:unknown,actorRecords:readonly {owner:string;actor:unknown}[],consents:readonly ActorConsent[]){
 uuid.parse(owner);const s=CastSceneDraft.parse(raw);const used=new Set<string>();
 const actors=s.roles.map(role=>{
  if(used.has(role.actor))throw Error("duplicate_cast_role");used.add(role.actor);
  const rows=actorRecords.filter(row=>row.owner===owner&&CharacterActorDraft.safeParse(row.actor).success&&CharacterActorDraft.parse(row.actor).id===role.actor);
  if(rows.length!==1)throw Error("actor_owner_or_version_unverified");
  const a=CharacterActorDraft.parse(rows[0].actor);
  if(a.identity!=="fictional"){
   const c=consents.filter(c=>c.owner===owner&&c.actorId===a.id&&c.version===a.version&&c.identity===a.identity&&c.purpose==="video_generation"&&c.status==="verified");
   if(c.length!==1||!c[0].faceAllowed||a.audio.length>0&&!c[0].voiceAllowed||[...a.images,...a.videos,...a.audio].some(id=>!c[0].assetIds.includes(id)))throw Error("actor_consent_required");
   if(a.images.length+a.videos.length===0)throw Error("actor_visual_reference_required");
  }else if(a.images.length+a.videos.length+a.audio.length>0){
   // Fictional label is not evidence that uploaded human media is fictional.
   throw Error("fictional_asset_provenance_required");
  }
  if(!s.generateAudio&&(a.audio.length||role.dialogue))throw Error("cast_audio_disabled");
  return {a,role};
 });
 const images=unique(actors.flatMap(x=>x.a.images)),videos=unique(actors.flatMap(x=>x.a.videos)),audio=unique(actors.flatMap(x=>x.a.audio));
 const prompt=[s.prompt,...actors.map(({a,role})=>[
  "Cast member: "+a.name+". Role: "+role.role+". Appearance: "+a.appearance,
  a.wardrobe&&"Wardrobe: "+a.wardrobe,
  s.generateAudio&&a.voice&&"Voice: "+a.voice,
  s.generateAudio&&a.language&&"Language: "+a.language,
  role.dialogue&&"Dialogue: "+role.dialogue,role.emotion&&"Emotion: "+role.emotion,role.motion&&"Motion: "+role.motion,
  a.images.length&&"Image reference positions: "+a.images.map(id=>images.indexOf(id)+1).join(", "),
  a.videos.length&&"Video reference positions: "+a.videos.map(id=>videos.indexOf(id)+1).join(", "),
  a.audio.length&&"Audio reference positions: "+a.audio.map(id=>audio.indexOf(id)+1).join(", ")
 ].filter(Boolean).join(". ")),s.style&&"Style: "+s.style,s.location&&"Location: "+s.location,s.camera&&"Camera: "+s.camera].filter(Boolean).join("\n\n");
 const base={prompt,duration:s.duration,aspect:s.aspect,generateAudio:s.generateAudio,...(s.seed===undefined?{}:{seed:s.seed})};
 const draft=MagiStudioDraft.parse(images.length||videos.length||audio.length?{...base,mode:"references",images,videos,audio}:{...base,mode:"text"});
 return {draft,cast:actors.map(({a})=>({id:a.id,version:a.version})),quote:magiStudioQuote(draft),hash:createHash("sha256").update(JSON.stringify({owner,actors,draft})).digest("hex"),dispatchEnabled:false,identityGuarantee:false};
}
