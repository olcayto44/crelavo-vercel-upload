// Refine model-proposed cue ranges to the user's original duration policy.
// Never invent cue indexes/timestamps, and preserve the raw model proposal for review.
import {z} from "zod";
import {prepareTranscriptHighlights,validateTranscriptHighlights} from "./studio-clipping-transcript-plan";
const proposed=z.strictObject({firstCue:z.number().int().nonnegative(),lastCue:z.number().int().nonnegative(),relevance:z.number().finite().min(0).max(1),reason:z.enum(["key_takeaway","demonstration","answer","story","announcement","hook"])});
type Proposed=z.infer<typeof proposed>;
export function refineSemanticCueWindows(raw:unknown,modelResult:unknown){
 const p=prepareTranscriptHighlights(raw),result=z.strictObject({requestHash:z.string().optional(),highlights:z.array(z.unknown()).max(10)}).parse(modelResult),accepted:Proposed[]=[],review:{proposal:Proposed;adjusted:Proposed;method:string;originalDurationMs:number}[]=[],rejected:string[]=[];
 const test=(candidate:Proposed)=>{try{return validateTranscriptHighlights(raw,{requestHash:p.requestHash,highlights:[...accepted,candidate]})}catch{return null}};
 for(const input of result.highlights){
  if(accepted.length>=p.scope.requested)break;
  const parsed=proposed.safeParse(input);if(!parsed.success){rejected.push("schema");continue;}
  const h=parsed.data,a=p.scope.cues[h.firstCue],b=p.scope.cues[h.lastCue];if(!a||!b||h.firstCue>h.lastCue){rejected.push("index");continue;}
  const duration=b.endMs-a.startMs;
  if(test(h)){accepted.push(h);review.push({proposal:h,adjusted:h,method:"exact",originalDurationMs:duration});continue;}
  let options:Proposed[]=[];
  if(duration<p.scope.minDurationMs){
   // Add adjacent context only; the entire proposed passage remains present.
   for(let i=h.firstCue;i>=0&&a.startMs-p.scope.cues[i].startMs<=p.scope.maxDurationMs;i--){
    for(let j=h.lastCue;j<p.scope.cues.length;j++){
     const d=p.scope.cues[j].endMs-p.scope.cues[i].startMs;if(d>p.scope.maxDurationMs)break;
     if(d>=p.scope.minDurationMs)options.push({...h,firstCue:i,lastCue:j});
    }
   }
   options.sort((x,y)=>(p.scope.cues[x.lastCue].endMs-p.scope.cues[x.firstCue].startMs)-(p.scope.cues[y.lastCue].endMs-p.scope.cues[y.firstCue].startMs)||x.firstCue-y.firstCue);
  }else if(duration>p.scope.maxDurationMs){
   // Keep a contiguous subrange inside the model's proposal. Never cross its boundaries.
   for(let i=h.firstCue;i<=h.lastCue;i++){
    for(let j=i;j<=h.lastCue;j++){const d=p.scope.cues[j].endMs-p.scope.cues[i].startMs;if(d>p.scope.maxDurationMs)break;if(d>=p.scope.minDurationMs)options.push({...h,firstCue:i,lastCue:j});}
   }
   options.sort((x,y)=>(p.scope.cues[y.lastCue].endMs-p.scope.cues[y.firstCue].startMs)-(p.scope.cues[x.lastCue].endMs-p.scope.cues[x.firstCue].startMs)||x.firstCue-y.firstCue);
  }
  const adjusted=options.find(c=>test(c));if(!adjusted){rejected.push("no_valid_context");continue;}
  accepted.push(adjusted);review.push({proposal:h,adjusted,method:duration<p.scope.minDurationMs?"adjacent_context":"bounded_subrange",originalDurationMs:duration});
 }
 return {...validateTranscriptHighlights(raw,{requestHash:p.requestHash,highlights:accepted}),review,rejected,hashEchoMatched:result.requestHash===p.requestHash,semanticReviewRequired:true,settlementReady:false as const};
}