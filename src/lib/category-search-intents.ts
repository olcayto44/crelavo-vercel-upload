import {sectorIntentTitles,hubIntentQueries} from "./sector-search-intents";
import {sectorLocales,slugs,sectorPath,sectorBase,type SectorLocale} from "./space-sector-locales";
export type CategoryIntentCluster="space-design"|"business-creative";
const localeFor=(language:string):SectorLocale|undefined=>sectorLocales.find(locale=>locale===language);
function key(query:string,locale:SectorLocale){const lower=query.trim().normalize("NFC").toLocaleLowerCase(locale).replace(/\s+/g," ");return locale==="tr"?lower.normalize("NFD").replace(/\p{M}/gu,"").replace(/ı/g,"i"):lower;}
export function categoryIntentRows(locale:SectorLocale){
 return [...slugs.map((slug,i)=>({query:sectorIntentTitles[locale][i],path:sectorPath(locale,slug),cluster:"space-design" as const})),...hubIntentQueries[locale].map((query,i)=>({query,path:i<2?sectorBase(locale):locale==="en"?"/business":"/"+locale+"/ecommerce-creative-packages",cluster:i<2?"space-design" as const:"business-creative" as const}))];
}
export function categoryIntentSeeds(language:string,cluster:CategoryIntentCluster):string[]{const locale=localeFor(language);return locale?categoryIntentRows(locale).filter(row=>row.cluster===cluster).map(row=>row.query.toLocaleLowerCase(locale)):[];}
export function categoryIntentTarget(keyword:string,language:string):string|null{const locale=localeFor(language);return locale?categoryIntentRows(locale).find(row=>key(row.query,locale)===key(keyword,locale))?.path??null:null;}
