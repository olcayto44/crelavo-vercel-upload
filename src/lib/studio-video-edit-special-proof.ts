import {z} from "zod";
import {normalizeCaptionSegments,type TimedCaption} from "./studio-video-edit-provider-plan";
// Validation contracts for reviewed results; not a claim of semantic AI quality.
const positive=z.number().finite().positive();
const geometry=z.object({width:z.number().int().positive().max(7680),height:z.number().int().positive().max(7680),durationMs:z.number().int().positive().max(7200000),hasAudio:z.boolean(),decoded:z.literal(true)});
export function verifySpecialVideoEditResult(operation:"background"|"object",source:unknown,output:unknown,review:unknown){
 const s=geometry.parse(source),o=geometry.parse(output);
 if(Math.abs(s.durationMs-o.durationMs)>500||s.width!==o.width||s.height!==o.height||s.hasAudio&&!o.hasAudio)throw Error("output_media_mismatch");
 if(operation==="background"){
  const alpha=z.strictObject({codec:z.literal("vp9"),mime:z.literal("video/webm"),sampleCount:z.number().int().min(3).max(30),framesWithMixedAlpha:z.number().int().positive(),verifiedBy:z.literal("worker_decoded_alpha")}).parse(review);
  if(alpha.framesWithMixedAlpha>alpha.sampleCount||alpha.framesWithMixedAlpha<Math.ceil(alpha.sampleCount*.67))throw Error("alpha_coverage_review");
  return {technicalProof:true,semanticReviewRequired:true,settlementReady:false};
 }
 if(operation==="object"){
  const mask=z.strictObject({reviewedFrames:z.number().int().min(3).max(120),targetAbsent:z.literal(true),backgroundConsistent:z.literal(true),reviewer:z.literal("authorized_human")}).parse(review);
  return {technicalProof:true,reviewedFrames:mask.reviewedFrames,semanticReviewRequired:false,settlementReady:false};
 }
 throw Error("unsupported_operation");
}
// Assemble timed provider results onto the original timeline without silently crossing chunk boundaries.
export function combineTimedTranscript(chunks:unknown,duration:number):TimedCaption[]{
 const span=positive.max(7200).parse(duration);
 const rows=z.array(z.strictObject({start: z.number().finite().nonnegative(),duration:positive.max(600),transcript:z.unknown()})).min(1).max(120).parse(chunks);
 let end=0;const cues:TimedCaption[]=[];
 for(const row of rows){
  if(Math.abs(row.start-end)>.05||row.start+row.duration>span+.05)throw Error("transcript_chunk_coverage");
  const parts=normalizeCaptionSegments(row.transcript,row.duration);
  for(const part of parts)cues.push({start:row.start+part.start,end:Math.min(span,row.start+part.end),text:part.text});
  end=row.start+row.duration;
 }
 if(Math.abs(end-span)>.05||cues.length>500||cues.some(c=>c.end<=c.start))throw Error("transcript_review_required");
 return cues;
}

export function verifyEnhanceTechnicalResult(source:unknown,output:unknown){
 const s=geometry.parse(source),o=geometry.parse(output);
 if(s.width!==o.width||s.height!==o.height||Math.abs(s.durationMs-o.durationMs)>500||s.hasAudio&&!o.hasAudio)throw Error("enhance_media_mismatch");
 return {technicalProof:true,sameResolution:true,semanticReviewRequired:true,settlementReady:false as const};
}


// Provider success and a cost receipt do not mean customer delivery is valid.
export function inspectObjectDeliveryGeometry(source:unknown,output:unknown){
 const s=geometry.parse(source),o=geometry.parse(output);
 const issues:string[]=[];
 if(s.width!==o.width||s.height!==o.height)issues.push("resolution_changed");
 if(Math.abs(s.durationMs-o.durationMs)>500)issues.push("duration_changed");
 if(s.hasAudio&&!o.hasAudio)issues.push("audio_lost");
 return {technicalProof:issues.length===0,issues,semanticReviewRequired:true as const,settlementReady:false as const};
}
