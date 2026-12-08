import {PublicModelPage,publicModelMetadata} from "@/components/PublicModelPage";
import {publicModels} from "@/lib/public-model-routes";
export function generateStaticParams(){return publicModels.map(m=>({model:m.id}));}
type Props={params:Promise<{model:string}>};
export async function generateMetadata({params}:Props){return publicModelMetadata("zh",(await params).model);}
export default async function Page({params}:Props){return <PublicModelPage locale="zh" id={(await params).model}/>;}
