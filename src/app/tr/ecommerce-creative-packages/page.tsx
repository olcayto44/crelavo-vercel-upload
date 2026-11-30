import {LocalizedBusiness,localizedBusinessMetadata} from "@/components/LocalizedBusiness";
export const metadata=localizedBusinessMetadata("tr");
export default function Page({searchParams}:{searchParams:Promise<{billing?:string|string[]}>}){return <LocalizedBusiness locale="tr" searchParams={searchParams}/>}
