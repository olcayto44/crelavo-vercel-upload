import {notFound} from "next/navigation";
import {ModelOptionPage,optionMetadata} from "@/components/models/ModelPages";
import {getModelOption,modelOptionIds} from "@/lib/model-options";
export const dynamicParams=false;
export function generateStaticParams(){return modelOptionIds.map(model=>({model}));}
export async function generateMetadata({params}:{params:Promise<{model:string}>}){const {model}=await params;return optionMetadata("de",model);}
export default async function Page({params}:{params:Promise<{model:string}>}){const {model}=await params;if(!getModelOption(model))notFound();return <ModelOptionPage locale="de" id={model}/>;}
