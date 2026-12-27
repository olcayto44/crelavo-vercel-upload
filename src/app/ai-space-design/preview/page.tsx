import SpaceDesignWorkspace from "@/components/SpaceDesignWorkspace";
import {parseSpaceLanguage} from "@/lib/space-design-i18n";
import {resolveSpaceConfiguration} from "@/lib/space-design-public-config";
export const metadata={title:"Space Design Studio Preview | Crelavo",robots:{index:false,follow:true},alternates:{canonical:"https://www.crelavo.com/ai-space-design/preview"}};
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const q=await searchParams;
 const value=(name:string)=>typeof q[name]==="string"?q[name] as string:null;
 const config=resolveSpaceConfiguration({property:value("property"),area:value("area"),style:value("style"),level:value("level"),purpose:value("purpose")});
 return <SpaceDesignWorkspace localPreview initialLang={parseSpaceLanguage(value("lang"))} initialConfiguration={config}/>;
}
