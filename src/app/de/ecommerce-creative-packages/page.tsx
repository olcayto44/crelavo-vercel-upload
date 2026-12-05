import {LocalizedBusiness,localizedBusinessMetadata} from "@/components/LocalizedBusiness";
export const metadata=localizedBusinessMetadata("de");
export default function Page({searchParams}:{searchParams:Promise<{billing?:string|string[]}>}){return <LocalizedBusiness locale="de" searchParams={searchParams}/>}
