import {SectorPage,sectorMetadata,sectorParams,type SectorProps} from "@/components/SpaceSectorPage";
export function generateStaticParams(){return sectorParams();}
export const dynamicParams=false;
export function generateMetadata(props:SectorProps){return sectorMetadata("ar",props);}
export default function Page({params}:SectorProps){return <SectorPage locale="ar" params={params}/>;}
