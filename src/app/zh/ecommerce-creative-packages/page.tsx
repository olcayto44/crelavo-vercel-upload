import {LocalizedBusiness,localizedBusinessMetadata} from "@/components/LocalizedBusiness";
export const metadata=localizedBusinessMetadata("zh");
export default function Page({searchParams}:{searchParams:Promise<{billing?:string|string[]}>}){return <LocalizedBusiness locale="zh" searchParams={searchParams}/>}
