// Preserve the provider's clock. Only merge zero-length tokens at an adjacent valid cue.
// Missing or negative timestamps, real overlaps and long gaps still require review.
export function reconcileScribeZeroLengthTokens(raw:unknown,duration:number){
 if(!raw||typeof raw!=="object"||!Array.isArray((raw as any).words)||!Number.isFinite(duration)||duration<=0||duration>600)throw Error("scribe_repair_scope");
 const data={...(raw as {words:any[];text?:unknown}),words:[...(raw as {words:any[]}).words]};
 if(data.words.length>20000||typeof data.text!=="string")throw Error("scribe_repair_scope");
 const result:any[]=[];let repaired=0,previous=-1;
 for(let i=0;i<data.words.length;i++){
  const w=data.words[i];
  if(!w||typeof w!=="object")throw Error("scribe_repair_word");
  if(w.type==="spacing"||w.type==="audio_event"){result.push({...w});continue;}
  if(w.type!=="word"||typeof w.text!=="string"||!w.text.trim()||typeof w.start!=="number"||typeof w.end!=="number"||!Number.isFinite(w.start)||!Number.isFinite(w.end)||w.start<0||w.end>duration+.05||w.end<w.start)throw Error("scribe_unrecoverable_clock");
  if(w.end>w.start){if(previous>=0&&w.start<result[previous].end-.05)throw Error("scribe_unrecoverable_overlap");result.push({...w});previous=result.length-1;continue;}
  const prior=previous>=0?result[previous]:null;
  let nextIndex=i+1;while(nextIndex<data.words.length&&data.words[nextIndex]?.type==="spacing")nextIndex++;
  const next=data.words[nextIndex],word=w.text.trim();
  // Only attach within the immediate adjacent timed word. Do not create an interval.
  if(prior&&Math.abs(w.start-prior.end)<=.12&&!result.slice(previous+1).some(x=>x.type==="audio_event")){
   const separator=result.slice(previous+1).some(x=>x.type==="spacing")?" ":"";
   const combined=prior.text+separator+word;if(combined.length>200)throw Error("scribe_repair_word_length");
   prior.text=combined;result.splice(previous+1);repaired++;
  }else if(next?.type==="word"&&typeof next.start==="number"&&typeof next.end==="number"&&next.end>next.start&&Math.abs(w.end-next.start)<=.12&&typeof next.text==="string"&&next.text.trim().length>0&&next.text.length<=200){
   const separator=nextIndex>i+1?" ":"",combined=word+separator+next.text;if(combined.length>200)throw Error("scribe_repair_word_length");
   // Work on a new array rather than mutating provider evidence.
   const tail=data.words.slice(nextIndex);tail[0]={...next,text:combined};data.words=[...data.words.slice(0,nextIndex),...tail];i=nextIndex-1;repaired++;
  }else throw Error("scribe_zero_length_unanchored");
 }
 return {transcript:{...data,words:result},repaired,originalWordCount:(raw as any).words.length,semanticReviewRequired:repaired>0};
}
