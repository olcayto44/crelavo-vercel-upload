import {SpaceDesignContact} from "@/components/SpaceDesignCommerce";
import {parseSpaceCommerceLocale} from "@/lib/space-commerce-locales";
export const metadata={title:"Space Design Contact | Crelavo",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{lang?:string}>}){
 const q=await searchParams;return <SpaceDesignContact lang={parseSpaceCommerceLocale(typeof q.lang==="string"?q.lang:null)} allowSend={process.env.VERCEL_ENV==="production"}/>;
}
