import {getCategory} from "@/lib/crelavo/categoryCatalog";
export type Query = Record<string,string|string[]|undefined>;
export const first=(value:Query[string])=>Array.isArray(value)?value[0]:value;
export function assistantStudioDestination(query:Query){
 const category=first(query.category)||"";
 const type=(first(query.type)||"").toLowerCase();
 const aliases:Record<string,string>={media:"video",video:"video","ai video":"video",drone:"drone_video",live_sales:"live_sales_agent",commerce:"campaign",app:"mobile_app",ecommerce:"website",avatar:"avatar",image:"image",documentary:"documentary",animation:"animation",website:"website","brand kit":"brand_kit"};
 const selected=getCategory(category)?.id||getCategory(aliases[category]||"")?.id||getCategory(aliases[type]||"")?.id||(/website/i.test(type)?"website":"video");
 const params=new URLSearchParams({category:selected});
 const lang=first(query.uiLang);
 if(lang&&["en","tr","de","fr","zh","es","ar"].includes(lang))params.set("uiLang",lang);
 return "/dashboard/studio?"+params.toString();
}

