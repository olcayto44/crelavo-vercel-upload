// Candidate model contracts only. No network, dispatch, or credit mutation.
export const SPECIAL_EDIT_MODELS={background:"bria/video/background-removal",object:"fal-ai/void-video-inpainting",subtitles:"fal-ai/elevenlabs/speech-to-text/scribe-v2"} as const;
type Scope={owner:string;projectId:string;requestId:string;sha256:string;chunkIndex?:number};
export function specialEditPayload(operation:keyof typeof SPECIAL_EDIT_MODELS,sourceUrl:string,scope:Scope,mask?:string,replacement?:string){
 const u=new URL(sourceUrl),uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 if(![scope.owner,scope.projectId,scope.requestId].every(x=>uuid.test(x))||!/^[a-f0-9]{64}$/.test(scope.sha256))throw Error("Invalid media scope");
 if(operation==="subtitles"&&(!Number.isInteger(scope.chunkIndex)||scope.chunkIndex!<0||scope.chunkIndex!>=120))throw Error("Invalid audio chunk");
 const path="/storage/v1/object/sign/"+(operation==="subtitles"?"studio-video-edit-audio":"studio-video-edit-transfer")+"/"+scope.owner+"/"+scope.projectId+"/"+scope.requestId+"/"+(operation==="subtitles"?scope.chunkIndex+"-":"")+scope.sha256+(operation==="subtitles"?".wav":".mp4");
 if(u.origin!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||u.username||u.password||u.hash||u.pathname!==path||[...u.searchParams.keys()].length!==1||!u.searchParams.get("token"))throw Error("Private scoped transfer required");
 if(operation==="background")return {model:SPECIAL_EDIT_MODELS.background,input:{video_url:sourceUrl,background_color:"Transparent",output_container_and_codec:"webm_vp9",preserve_audio:true}};
 if(operation==="object"){
  if(!mask?.trim()||!replacement?.trim()||mask.length>500||replacement.length>500)throw Error("Removal target and background required");
  return {model:SPECIAL_EDIT_MODELS.object,input:{video_url:sourceUrl,mask_prompt:mask.trim(),prompt:replacement.trim(),enable_pass2_refinement:false,enable_safety_checker:true}};
 }
 if(operation==="subtitles")return {model:SPECIAL_EDIT_MODELS.subtitles,input:{audio_url:sourceUrl,tag_audio_events:false,diarize:false}};
 throw Error("Unsupported operation");
}
export function scribeWordsToCaptions(raw:unknown,duration:number,offset=0){
 if(!Number.isFinite(duration)||duration<=0||duration>600||!Number.isFinite(offset)||offset<0||!raw||typeof raw!=="object")throw Error("Invalid transcription scope");
 const data=raw as {words?:unknown;text?:unknown};
 if(!Array.isArray(data.words)||data.words.length>20000||typeof data.text!=="string")throw Error("Invalid timed transcript");
 const cues:{start:number;end:number;text:string}[]=[];
 let current:{start:number;end:number;text:string}|null=null,last=0,space=false;
 const flush=()=>{if(current)cues.push({...current,start:current.start+offset,end:current.end+offset});current=null;};
 for(const item of data.words){
  if(!item||typeof item!=="object")throw Error("Invalid transcript word");
  const w=item as Record<string,unknown>;
  if(w.type==="spacing"){space=true;continue;}
  if(w.type==="audio_event")continue;
  if(w.type!=="word"||typeof w.text!=="string"||!w.text.trim()||w.text.length>200||typeof w.start!=="number"||typeof w.end!=="number"||!Number.isFinite(w.start)||!Number.isFinite(w.end)||w.start<0||w.end<=w.start||w.end>duration+.05||w.start<last-.05)throw Error("Invalid word timestamps");
  const start=Math.max(last,w.start),end=Math.min(duration,w.end),word=w.text.trim();
  if(end<=start)throw Error("Invalid clipped word");
  if(current&&(end-current.start>5||start-current.end>.7||current.text.length+word.length+1>84))flush();
  if(current){current.text+=(space?" ":"")+word;current.end=end;}else current={start,end,text:word};
  last=end;space=false;
  if(/[.!?。！？]$/.test(word))flush();
 }
 flush();
 if(cues.length>500||(!cues.length&&data.text.trim()))throw Error("Caption review required");
 return cues;
}
// Public provider estimates, not approved tariffs. Monetary units are micro USD.
export function candidateVideoEditCost(operation:"enhance"|"upscale"|"background"|"object"|"subtitles",seconds:number,target:"1080p"|"2k"|"4k"="1080p"){
 if(!Number.isFinite(seconds)||seconds<=0||seconds>(operation==="subtitles"?7200:30)||operation==="background"&&seconds>=30)throw Error("Initial duration limit");
 const rates={ "1080p":7200,"2k":14400,"4k":28800 };
 let amount:number;
 if(operation==="object")amount=100000; // one pass plus automatically generated mask, not provider receipt
 else if(operation==="subtitles")amount=Math.max(1,Math.ceil(seconds/60))*8000; // conservative per-request rounded-minute estimate; 8s pilot billed one minute
 else if(operation==="background")amount=Math.ceil(seconds)*140000;
 else {if(!Object.hasOwn(rates,target))throw Error("Invalid target");amount=Math.ceil(seconds)*rates[target];}
 return {estimatedMicroUSD:amount,active:false,accountRateVerified:false,credits:null};
}

// Use verified net receipts divided by all granted credits, including bonuses.
// Margin covers provider and non-provider variable cost. Never activate from this calculation.
export function draftVideoEditSaleCredits(costMicroUSD:number,netMicroUSDPerCredit:number,variableOverheadMicroUSD:number,marginBasisPoints:number){
 if(![costMicroUSD,netMicroUSDPerCredit,variableOverheadMicroUSD,marginBasisPoints].every(Number.isSafeInteger)||costMicroUSD<=0||netMicroUSDPerCredit<=0||variableOverheadMicroUSD<0||marginBasisPoints<0||marginBasisPoints>=10000)throw Error("Verified commercial inputs required");
 const total=BigInt(costMicroUSD)+BigInt(variableOverheadMicroUSD);
 const denominator=BigInt(netMicroUSDPerCredit)*BigInt(10000-marginBasisPoints);
 const numerator=total*BigInt(10000);
 const credits=(numerator+denominator-BigInt(1))/denominator;
 if(credits>BigInt(Number.MAX_SAFE_INTEGER))throw Error("Credit price outside range");
 return {suggestedCredits:Number(credits),active:false,requiresApprovedAccountTariff:true};
}

// Inactive estimates only; V3 is distinct from the legacy background endpoint.
export function draftBriaV3Cost(seconds:number){
 if(!Number.isFinite(seconds)||seconds<=0||seconds>=30)throw Error("Initial duration limit");
 return {model:"bria/video/background-removal/v3",estimatedMicroUSD:Math.ceil(seconds)*50000,active:false,credits:null,accountRateVerified:false};
}
export function draftSubtitleChunkCost(chunks:readonly number[]){
 if(!Array.isArray(chunks)||chunks.length<1||chunks.length>120||chunks.some(s=>!Number.isFinite(s)||s<=0||s>600)||chunks.reduce((a,b)=>a+b,0)>7200)throw Error("Invalid subtitle chunks");
 return {model:SPECIAL_EDIT_MODELS.subtitles,estimatedMicroUSD:chunks.reduce((n,s)=>n+Math.max(1,Math.ceil(s/60))*8000,0),active:false,credits:null,accountRateVerified:false};
}

// Commercial draft only. The billing basis differs between providers; never
// treat a per-unit model as a per-second model, or approve a customer tariff here.
export type VideoEditCommercialInput=
 | {operation:"upscale";seconds:number;target:"1080p"|"2k"|"4k"}
 | {operation:"enhance";seconds:number;maxProviderUnits:number}
 | {operation:"background";seconds:number}
 | {operation:"object";seconds:number;maxProviderUnits:number}
 | {operation:"subtitles";seconds:number;audioChunks:readonly number[]}
 | {operation:"semantic_clipping";seconds:number;audioChunks:readonly number[];maxSemanticMicroUSD:number};
export type VideoEditCommercialTerms={netMicroUSDPerCredit:number;variableOverheadMicroUSD:number;marginBasisPoints:number};
export function draftVideoEditCommercialQuote(input:VideoEditCommercialInput,terms:VideoEditCommercialTerms){
 const long=input.operation==="subtitles"||input.operation==="semantic_clipping";
 if(!Number.isFinite(input.seconds)||input.seconds<=0||input.seconds>(long?7200:30))throw Error("Invalid verified source duration");
 const lines:{model:string;billingBasis:string;estimatedMicroUSD:number}[]=[];
 const add=(model:string,billingBasis:string,estimatedMicroUSD:number)=>{
  if(!Number.isSafeInteger(estimatedMicroUSD)||estimatedMicroUSD<=0)throw Error("Invalid provider cost bound");
  lines.push({model,billingBasis,estimatedMicroUSD});
 };
 const units=(n:number)=>{if(!Number.isSafeInteger(n)||n<1||n>100000)throw Error("Verified upper unit bound required");return n;};
 switch(input.operation){
  case "upscale":add("fal-ai/bytedance-upscaler/upscale/video","target_adjusted_seconds",candidateVideoEditCost("upscale",input.seconds,input.target).estimatedMicroUSD);break;
  case "enhance":add("topaz/upscale/video/precision","bounded_provider_units",units(input.maxProviderUnits)*10000);break;
  case "background":add("bria/video/background-removal/v3","rounded_seconds",draftBriaV3Cost(input.seconds).estimatedMicroUSD);break;
  case "object":add(SPECIAL_EDIT_MODELS.object,"bounded_provider_units",units(input.maxProviderUnits)*50000);break;
  case "subtitles":
  case "semantic_clipping":{
   const chunkCost=draftSubtitleChunkCost(input.audioChunks);
   if(Math.abs(input.audioChunks.reduce((a,b)=>a+b,0)-input.seconds)>.001)throw Error("Audio chunks do not cover verified source duration");
   add(chunkCost.model,"rounded_minutes_per_chunk",chunkCost.estimatedMicroUSD);
   if(input.operation==="semantic_clipping")add("openrouter/router:openai/gpt-4o-mini","explicit_inference_cost_cap",input.maxSemanticMicroUSD);
   break;
  }
  default:throw Error("Unknown operation");
 }
 const providerCostMicroUSD=lines.reduce((n,line)=>n+line.estimatedMicroUSD,0);
 const sale=draftVideoEditSaleCredits(providerCostMicroUSD,terms.netMicroUSDPerCredit,terms.variableOverheadMicroUSD,terms.marginBasisPoints);
 return {operation:input.operation,lines,providerCostMicroUSD,variableOverheadMicroUSD:terms.variableOverheadMicroUSD,marginBasisPoints:terms.marginBasisPoints,suggestedCredits:sale.suggestedCredits,active:false as const,dispatchEnabled:false as const,accountRateVerified:false as const,requiresApprovedAccountTariff:true as const};
}

/** Separate candidates: keep the already tested legacy contract intact. No dispatch. */
export function reviewedSpecialEditPayload(operation:"enhance"|"background"|"object"|"subtitles",sourceUrl:string,scope:Scope,mask?:string,replacement?:string){
 if(operation==="enhance"){
  // Reuse the isolated signed MP4 scope validator; discard the legacy payload.
  specialEditPayload("background",sourceUrl,scope);
  return {model:"topaz/upscale/video/precision",input:{video_url:sourceUrl,model:"Proteus",upscale_factor:1,H264_output:true,enable_safety_checker:true},dispatchEnabled:false as const};
 }
 const candidate=specialEditPayload(operation,sourceUrl,scope,mask,replacement);
 if(operation==="background")return {model:"bria/video/background-removal/v3",input:{...candidate.input,auto_zoom:false},dispatchEnabled:false as const};
 return {...candidate,dispatchEnabled:false as const};
}


// VOID's isolated real test returned 7.084s for a roughly 2s source and lost its audio.
// Keep a separate, non-dispatchable alternative; never silently retry a billed request.
export function draftBriaObjectRemoval(sourceUrl:string,scope:Scope,target:string,sourceDurationMs:number){
 if(!Number.isSafeInteger(sourceDurationMs)||sourceDurationMs<500||sourceDurationMs>=5000)throw Error("Bria erase source duration requires review");
 if(typeof target!=="string"||!target.trim()||target.length>500)throw Error("Removal target required");
 specialEditPayload("background",sourceUrl,scope);
 return {model:"bria/video/erase/prompt",input:{video_url:sourceUrl,prompt:target.trim(),output_container_and_codec:"mp4_h264",auto_trim:false,preserve_audio:true},dispatchEnabled:false as const,accountRateVerified:false as const,semanticReviewRequired:true as const};
}
