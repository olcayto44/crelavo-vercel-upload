import {spaceLanguages,type SpaceLanguage} from "./space-design-i18n.ts";
export const spaceOutputs=["single","alternatives","budgets","views","comparison","presentation","video"] as const;
export type SpaceOutput=typeof spaceOutputs[number];
export const spaceImageFormats=["PNG","JPG"] as const;
export const spaceResolutions=["HD","2K","4K"] as const;
export const spaceVideoDurations=[5,10,15,30,60] as const;
export const spaceVideoRatios=["16:9","9:16","1:1"] as const;
export const spacePresenters=["none","self","catalog"] as const;
export const spaceNarrations=["none","recording","ai"] as const;
export const spacePackageIds=["starter","professional","business"] as const;
export type SpacePackageId=typeof spacePackageIds[number];
export const spacePackages=spacePackageIds.map(id=>({id,price:null,credits:null,checkoutEnabled:false as const}));
export const spaceCommercialPlanning={dispatchEnabled:false,checkoutEnabled:false,credits:null,estimatedSeconds:null} as const;
type Inputs={output?:string;imageFormat?:string;resolution?:string;views?:number;duration?:number;ratio?:string;language?:string;presenter?:string;narration?:string;subtitles?:boolean;lipSync?:boolean;script?:string};
export function resolveSpaceDelivery(input:Inputs={}){
 const output=spaceOutputs.find(v=>v===input.output)??"single";
 const imageFormat=spaceImageFormats.find(v=>v===input.imageFormat)??"PNG";
 const resolution=output==="video"?"HD":spaceResolutions.find(v=>v===input.resolution)??"HD";
 const views=Number.isInteger(input.views)&&input.views!>=2&&input.views!<=6?input.views!:2;
 const duration=spaceVideoDurations.find(v=>v===input.duration)??15;
 const ratio=spaceVideoRatios.find(v=>v===input.ratio)??"16:9";
 const language:SpaceLanguage=spaceLanguages.find(v=>v===input.language)??"en";
 const presenter=spacePresenters.find(v=>v===input.presenter)??"none";
 const narration=spaceNarrations.find(v=>v===input.narration)??"none";
 return {output,imageFormat,resolution,views,duration,ratio,language,presenter,narration,subtitles:(narration!=="none"||presenter==="self")&&input.subtitles===true,lipSync:presenter!=="none"&&narration!=="none"&&input.lipSync===true,script:narration==="ai"?(input.script??"").slice(0,3000):""};
}
export type SpaceDelivery=ReturnType<typeof resolveSpaceDelivery>;
export function spaceDeliverySpec(choice:SpaceDelivery){
 if(choice.output==="video")return {count:1,format:"MP4",resolution:choice.resolution,duration:choice.duration,ratio:choice.ratio,...spaceCommercialPlanning};
 if(choice.output==="presentation")return {count:1,format:"PDF",resolution:null,duration:null,ratio:null,...spaceCommercialPlanning};
 const count=choice.output==="alternatives"||choice.output==="budgets"?4:choice.output==="views"?choice.views:1;
 return {count,format:choice.imageFormat,resolution:choice.resolution,duration:null,ratio:null,...spaceCommercialPlanning};
}

