import {z} from "zod";
const sha=z.string().regex(/^[a-f0-9]{64}$/),uuid=z.string().uuid();
const cue=z.strictObject({start:z.number().finite().nonnegative(),end:z.number().finite().positive(),text:z.string().trim().min(1).max(500)});
const schema=z.strictObject({chunkIndex:z.number().int().min(0).max(119),offsetMs:z.number().int().nonnegative(),durationMs:z.number().int().min(1).max(600000),sourceSha256:sha,quoteHash:sha,taskId:uuid,resultHash:sha,state:z.literal("completed_review"),cues:z.array(cue).max(500)});
export function assembleVerifiedSubtitleChunks(raw:unknown,scope:{durationMs:number;sourceSha256:string;quoteHash:string}){
 const total=z.number().int().min(1).max(7200000).parse(scope.durationMs);
 sha.parse(scope.sourceSha256);sha.parse(scope.quoteHash);
 const rows=z.array(schema).min(1).max(120).parse(raw).sort((a,b)=>a.chunkIndex-b.chunkIndex);
 let cursor=0,lastEnd=0;
 const tasks=new Set<string>(),cues:z.infer<typeof cue>[]=[];
 for(const [index,row] of rows.entries()){
  if(row.chunkIndex!==index||row.offsetMs!==cursor||row.sourceSha256!==scope.sourceSha256||row.quoteHash!==scope.quoteHash||tasks.has(row.taskId))throw Error("subtitle_chunk_scope_or_coverage");
  const end=cursor+row.durationMs;
  if(end>total)throw Error("subtitle_chunk_outside_source");
  for(const c of row.cues){
   if(c.start<cursor/1000||c.end>end/1000+.000001||c.start<lastEnd-.000001||c.end<=c.start||/[\r\n\u0000]/.test(c.text))throw Error("subtitle_cue_review");
   cues.push(c);lastEnd=c.end;
  }
  cursor=end;tasks.add(row.taskId);
 }
 if(cursor!==total)throw Error("subtitle_incomplete");
 function clock(seconds:number){const n=Math.round(seconds*1000),h=Math.floor(n/3600000),m=Math.floor(n/60000)%60,s=Math.floor(n/1000)%60,ms=n%1000;return [h,m,s].map(v=>String(v).padStart(2,"0")).join(":")+","+String(ms).padStart(3,"0");}
 if(cues.some(c=>Math.round(c.end*1000)<=Math.round(c.start*1000)))throw Error("subtitle_timestamp_resolution");
 const srt=cues.map((c,i)=>String(i+1)+"\n"+clock(c.start)+" --> "+clock(c.end)+"\n"+c.text).join("\n\n")+(cues.length?"\n":"");
 // WebVTT uses the same verified millisecond clock, with a decimal separator.
 const vtt="WEBVTT\n\n"+cues.map((c,i)=>String(i+1)+"\n"+clock(c.start).replace(",",".")+" --> "+clock(c.end).replace(",",".")+"\n"+c.text.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")).join("\n\n")+(cues.length?"\n":"");
 // A transcript is not a cost receipt. Existing timeline supports at most 500 cues.
 return {cues,srt,vtt,chunkCount:rows.length,editorImportEligible:cues.length>0&&cues.length<=500,settlementReady:false as const};
}
