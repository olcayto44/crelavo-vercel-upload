import {SpaceDesignCreditCheckout} from "@/components/SpaceDesignCommerce";
import {parseSpaceCommerceLocale} from "@/lib/space-commerce-locales";
export const metadata={title:"Space Design Credit Packages | Crelavo",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{lang?:string;pack?:string;billing?:string}>}){
 const q=await searchParams;return <SpaceDesignCreditCheckout lang={parseSpaceCommerceLocale(typeof q.lang==="string"?q.lang:null)} initialPack={typeof q.pack==="string"?q.pack:undefined} initialBilling={typeof q.billing==="string"?q.billing:undefined}/>;
}
