import {createHash} from "node:crypto";
import {z} from "zod";
import {MagiStudioDraft,magiStudioQuote,type MagiStudioDraft as Draft} from "./poyo-magi-full-contract";
const uuid=z.string().uuid(),desc=z.string().trim().min(1).max(1500),refs=z.array(uuid).max(10).default([]);
const character=z.strictObject({name:z.string().trim().min(1).max(120),appearance:desc,wardrobe:desc.optional(),referenceImages:refs,referenceVideos:z.array(uuid).max(5).default([])});
const voice=z.strictObject({speaker:z.string().trim().min(1).max(120),language:z.string().trim().min(1).max(80),accent:desc.optional(),tone:desc,pace:desc.optional(),referenceAudio:z.array(uuid).max(5).default([])});
const visual=z.strictObject({style:desc,palette:desc.optional(),lighting:desc.optional(),camera:desc.optional(),location:desc.optional(),referenceImages:refs,referenceVideos:z.array(uuid).max(5).default([])});
const brand=z.strictObject({name:z.string().trim().min(1).max(120),appearance:desc,referenceImages:refs});
export const MagiContinuityProfile=z.strictObject({
 id:uuid,version:z.number().int().positive(),name:z.string().trim().min(1).max(120),
 character:character.optional(),voice:voice.optional(),visual:visual.optional(),brand:brand.optional(),
 seed:z.number().int().min(0).max(2147483647).optional()
});
export const MagiContinuityScene=z.strictObject({prompt:z.string().trim().min(1).max(15000),duration:z.number().int().min(4).max(30),aspect:z.enum(["16:9","9:16","1:1","4:3","3:4","21:9"]).default("16:9"),generateAudio:z.boolean().default(true),continuityNote:desc.optional(),previousFrame:uuid.optional(),motionReference:uuid.optional(),mode:z.enum(["references","frames"]).default("references"),lastFrame:uuid.optional()});
const uniq=(v:string[])=>[...new Set(v)];
// Owner and immutable version must be checked against persisted profile by caller.
// Compile only provider-documented fields; no fake voice ID or identity lock parameter.
export function compileMagiContinuity(rawProfile:unknown,rawScene:unknown,owner:string){
 const p=MagiContinuityProfile.parse(rawProfile),s=MagiContinuityScene.parse(rawScene);uuid.parse(owner);
 const images=uniq([...(p.character?.referenceImages??[]),...(p.visual?.referenceImages??[]),...(p.brand?.referenceImages??[]),...(s.previousFrame?[s.previousFrame]:[])]);
 const videos=uniq([...(p.character?.referenceVideos??[]),...(p.visual?.referenceVideos??[]),...(s.motionReference?[s.motionReference]:[])]);
 const audio=uniq(p.voice?.referenceAudio??[]);
 if(s.mode==="frames"&&!s.previousFrame)throw Error("continuity_first_frame_required");
 if(s.mode==="frames"&&(p.character?.referenceImages.length||p.character?.referenceVideos.length||p.visual?.referenceImages.length||p.visual?.referenceVideos.length||p.brand?.referenceImages.length||audio.length||s.motionReference))throw Error("continuity_frame_reference_conflict");
 if(s.mode==="references"&&s.lastFrame)throw Error("continuity_last_frame_requires_frames");
 if(!s.generateAudio&&audio.length)throw Error("continuity_voice_requires_audio");
 const lines=[s.prompt];
 if(p.character)lines.push("Recurring character: "+p.character.name+". Appearance: "+p.character.appearance+(p.character.wardrobe?". Wardrobe: "+p.character.wardrobe:"")+". Maintain identity and wardrobe unless explicitly changed in the approved profile.");
 if(p.voice&&s.generateAudio)lines.push("Speaker: "+p.voice.speaker+". Language: "+p.voice.language+". Voice tone: "+p.voice.tone+(p.voice.accent?". Accent: "+p.voice.accent:"")+(p.voice.pace?". Pace: "+p.voice.pace:"")+". Follow authorized voice references if present.");
 if(p.visual)lines.push("Visual continuity: "+[p.visual.style,p.visual.palette,p.visual.lighting,p.visual.camera,p.visual.location].filter(Boolean).join(". "));
 if(p.brand)lines.push("Preserve product and brand appearance: "+p.brand.name+". "+p.brand.appearance);
 if(s.continuityNote)lines.push("Scene continuity: "+s.continuityNote);
 if(s.mode==="references"){
  if(p.character?.referenceImages.length)lines.push("Character reference image positions: "+p.character.referenceImages.map(id=>images.indexOf(id)+1).join(", "));
  if(p.visual?.referenceImages.length)lines.push("Style and location reference image positions: "+p.visual.referenceImages.map(id=>images.indexOf(id)+1).join(", "));
  if(p.brand?.referenceImages.length)lines.push("Product reference image positions: "+p.brand.referenceImages.map(id=>images.indexOf(id)+1).join(", "));
  if(s.previousFrame)lines.push("Previous scene ending reference image position: "+(images.indexOf(s.previousFrame)+1));
 }
 const base={prompt:lines.join("\n\n"),duration:s.duration,generateAudio:s.generateAudio,...(p.seed===undefined?{}:{seed:p.seed})};
 const draft:Draft=MagiStudioDraft.parse(s.mode==="frames"?{...base,mode:"frames",aspect:"auto",frames:[s.previousFrame,...(s.lastFrame?[s.lastFrame]:[])]}:images.length||videos.length||audio.length?{...base,mode:"references",aspect:s.aspect,images,videos,audio}:{...base,mode:"text",aspect:s.aspect});
 const hash=createHash("sha256").update(JSON.stringify({owner,profile:p,draft})).digest("hex");
 return {profileId:p.id,profileVersion:p.version,hash,draft,quote:magiStudioQuote(draft),continuityGuarantee:false as const,dispatchEnabled:false as const};
}
