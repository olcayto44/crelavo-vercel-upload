import {resolveSpaceSelection,spaceStyles,spacePurposes} from "./space-design-options.ts";
import {levels} from "./staging-levels.ts";
export function resolveSpaceConfiguration(params:{property?:string|null;area?:string|null;style?:string|null;level?:string|null;purpose?:string|null}={}){
 const selection=resolveSpaceSelection(params.property,params.area);
 return {...selection,style:spaceStyles.find(v=>v===params.style)??spaceStyles[0],level:levels.find(v=>v.id===params.level)?.id??"standard",purpose:spacePurposes.find(v=>v===params.purpose)??"concept"};
}
export function spaceStudioHref(lang:string,config:ReturnType<typeof resolveSpaceConfiguration>){
 return "/dashboard/real-estate?"+new URLSearchParams({lang,property:config.property,area:config.area,style:config.style,level:config.level,purpose:config.purpose}).toString();
}


export function spaceStudioPreviewHref(lang:string,config:ReturnType<typeof resolveSpaceConfiguration>){
 return spaceStudioHref(lang,config).replace("/dashboard/real-estate?","/ai-space-design/preview?");
}
