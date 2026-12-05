import {LocalizedBusiness,localizedBusinessMetadata} from "@/components/LocalizedBusiness";
export const metadata=localizedBusinessMetadata("fr");
export default function Page({searchParams}:{searchParams:Promise<{billing?:string|string[]}>}){return <LocalizedBusiness locale="fr" searchParams={searchParams}/>}
