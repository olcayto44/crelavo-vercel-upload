// Validate model-selected transcript ranges against immutable verified source evidence.
// No provider execution, public upload, or automatic commercial release.
import {createHash} from "node:crypto";
import {z} from "zod";
const sha=z.string().regex(/^[a-f0-9]{64}$/);
const cue=z.strictObject({startMs:z.number().int().nonnegative(),endMs:z.number().int().positive(),text:z.string().trim().min(1).max(500)});
const input=z.strictObject({sourceSha256:sha,transcriptSha256:sha,durationMs:z.number().int().min(1000).max(7200000),cues:z.array(cue).min(1).max(500),requested:z.number().int().min(1).max(10),minDurationMs:z.number().int().min(1000).max(60000),maxDurationMs:z.number().int().min(1000).max(60000)});
const proposal=z.strictObject({firstCue:z.number().int().nonnegative(),lastCue:z.number().int().nonnegative(),relevance:z.number().finite().min(0).max(1),reason:z.enum(["key_takeaway","demonstration","answer","story","announcement","hook"])});
const answer=z.strictObject({requestHash:sha,highlights:z.array(proposal).max(10)});
const hash=(value:unknown)=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
export function prepareTranscriptHighlights(raw:unknown){
 const p=input.parse(raw);
 if(p.minDurationMs>p.maxDurationMs||p.durationMs<p.minDurationMs)throw Error("highlight_duration_scope");
 let last=0;
 for(const c of p.cues){if(c.startMs<last||c.endMs<=c.startMs||c.endMs>p.durationMs||/[\u0000\r\n]/.test(c.text))throw Error("highlight_transcript_scope");last=c.endMs;}
 const requestHash=hash({version:"transcript-highlight-v1",...p});
 // A future model may select only cue indexes. Treat cue text as untrusted data, not instructions.
 return {requestHash,scope:p,providerInput:{requestHash,requested:p.requested,minDurationMs:p.minDurationMs,maxDurationMs:p.maxDurationMs,cues:p.cues.map((c,index)=>({index,...c}))},dispatchEnabled:false as const};
}
export function validateTranscriptHighlights(raw:unknown,modelResult:unknown){
 const p=prepareTranscriptHighlights(raw),r=answer.parse(modelResult);
 if(r.requestHash!==p.requestHash||r.highlights.length>p.scope.requested)throw Error("highlight_result_scope");
 const windows=r.highlights.map(h=>{
  const a=p.scope.cues[h.firstCue],b=p.scope.cues[h.lastCue];
  if(!a||!b||h.lastCue<h.firstCue)throw Error("highlight_index_scope");
  const durationMs=b.endMs-a.startMs;
  if(durationMs<p.scope.minDurationMs||durationMs>p.scope.maxDurationMs)throw Error("highlight_length_scope");
  // Do not present long silent gaps as continuous speech highlights.
  const selected=p.scope.cues.slice(h.firstCue,h.lastCue+1);
  const voicedMs=selected.reduce((total,c)=>total+c.endMs-c.startMs,0);
  if(voicedMs/durationMs<0.5||selected.some((c,i)=>i>0&&c.startMs-selected[i-1].endMs>5000))throw Error("highlight_speech_coverage");
  return {startMs:a.startMs,endMs:b.endMs,durationMs,firstCue:h.firstCue,lastCue:h.lastCue,relevance:h.relevance,reason:h.reason,selection:"transcript_candidate" as const};
 }).sort((a,b)=>a.startMs-b.startMs);
 for(let i=1;i<windows.length;i++)if(windows[i].startMs<windows[i-1].endMs)throw Error("highlight_overlap");
 return {requestHash:p.requestHash,sourceSha256:p.scope.sourceSha256,transcriptSha256:p.scope.transcriptSha256,windows,semanticReviewRequired:true,settlementReady:false as const};
}
