// Public list prices observed 2026-11-29. Not a customer tariff or a provider invoice.
// Do not compare mismatched resolution, duration, input modes, or model versions.
// Provider readiness and quality require observed generation, decode and delivery.
const checked="2026-11-29";
const catalog=[
 {id:"runway-gen4.5",provider:"runway",model:"gen4.5",family:"runway-gen4.5",resolution:"720p",mode:"text_to_video",durations:[2,3,4,5,6,7,8,9,10],aspects:["16:9","9:16"],unit:"second",microUSD:120000,keys:["RUNWAY_API_KEY","RUNWAYML_API_SECRET"],source:"https://docs.dev.runwayml.com/guides/pricing/"},
 {id:"hailuo-2.3",provider:"fal",model:"fal-ai/minimax/hailuo-2.3/standard/text-to-video",family:"hailuo-2.3",resolution:"768p",mode:"text_to_video",durations:[6,10],aspects:[],unit:"clip",microUSD:280000,keys:["FAL_KEY","FAL_API_KEY"],source:"https://fal.ai/models/fal-ai/minimax/hailuo-2.3/standard/text-to-video"},
 {id:"hailuo-2.3",provider:"fal",model:"fal-ai/minimax/hailuo-2.3/pro/text-to-video",family:"hailuo-2.3",resolution:"1080p",mode:"text_to_video",durations:[],aspects:[],unit:"clip",microUSD:490000,keys:["FAL_KEY","FAL_API_KEY"],source:"https://fal.ai/models/fal-ai/minimax/hailuo-2.3/pro/text-to-video"},
 {id:"wan-2.2",provider:"fal",model:"fal-ai/wan/v2.2-a14b/text-to-video/turbo",family:"wan-2.2",resolution:"720p",mode:"text_to_video",durations:[],aspects:[],unit:"clip",microUSD:100000,keys:["FAL_KEY","FAL_API_KEY"],source:"https://fal.ai/models/fal-ai/wan/v2.2-a14b/text-to-video/turbo"},
 {id:"hailuo-2.3",provider:"minimax",model:"MiniMax-Hailuo-2.3",family:"hailuo-2.3",resolution:"unverified",mode:"text_to_video",durations:[],aspects:[],unit:"unknown",microUSD:null,keys:["MINIMAX_API_KEY"],source:"https://platform.minimax.io/subscribe/token-plan?tab=api-enterprise"},
 {id:"magi-2",provider:"poyo",model:"magi-2",family:"magi-2",resolution:"1080p",mode:"text_to_video",durations:Array.from({length:27},(_,i)=>i+4),aspects:["16:9","9:16","1:1","4:3","3:4","21:9"],unit:"second",microUSD:80000,keys:["POYO_API_KEY"],source:"https://poyo.ai/models/magi-2"}
] as const;
export function compareVideoProviderEvidence(input:{modelId:string;duration:number;aspect:string},env:Record<string,string|undefined>){
 return catalog.filter(x=>x.id===input.modelId).map(x=>{
 const supported=(x.durations as readonly number[]).includes(input.duration)&&(x.aspects as readonly string[]).includes(input.aspect);
 const listEstimateMicroUSD=supported&&x.unit==="second"&&x.microUSD!==null?x.microUSD*input.duration:null;
 return {provider:x.provider,model:x.model,resolution:x.resolution,mode:x.mode,documentedDurations:[...x.durations],documentedAspects:[...x.aspects],publishedPriceMicroUSD:x.microUSD,unit:x.unit,priceNote:x.id==="hailuo-2.3"&&x.resolution==="768p"?"6s = $0.28; 10s = $0.56":null,listEstimateMicroUSD,source:x.source,checked,documentedRequestCompatible:supported,configured:x.keys.some(k=>!!env[k]?.trim()),qualityScore:null,invoiceVerified:false,dispatchEnabled:false as const};
 });
}
// Return a recommendation only for an exact requested model and documented shape.
// No automatic execution, no quality guesses and no different-model substitutions.
export function suggestVideoRoute(input:{modelId:string;duration:number;aspect:string},env:Record<string,string|undefined>){
 const candidates=compareVideoProviderEvidence(input,env).filter(x=>x.configured&&x.documentedRequestCompatible&&x.listEstimateMicroUSD!==null);
 return candidates.sort((a,b)=>a.listEstimateMicroUSD!-b.listEstimateMicroUSD!||a.provider.localeCompare(b.provider))[0]??null;
}
