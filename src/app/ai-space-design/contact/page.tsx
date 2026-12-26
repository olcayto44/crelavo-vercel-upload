import {SpaceDesignContact} from "@/components/SpaceDesignCommerce";
import {parseSpaceLanguage} from "@/lib/space-design-i18n";
export const metadata={title:"Space Design Contact | Crelavo",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{lang?:string}>}){
 const q=await searchParams;return <SpaceDesignContact lang={parseSpaceLanguage(typeof q.lang==="string"?q.lang:null)} allowSend={process.env.VERCEL_ENV==="production"}/>;
}
