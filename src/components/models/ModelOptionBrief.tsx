import {InlineAssistant} from "@/components/assistant-work/InlineAssistant";
import {modelOptions} from "@/lib/model-options";
import type {ModelLocale} from "@/lib/ai-models";
export function ModelOptionBrief({name,category,locale}:{name:string;category:string;locale:ModelLocale;expanded?:boolean}){const id=modelOptions.find(m=>m.name===name)?.id;return <InlineAssistant category={category} modelId={id} modelName={name} locale={locale}/>}
