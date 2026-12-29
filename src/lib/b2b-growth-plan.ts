import {b2bMarkets} from "./b2b-research";
import {dailySelection} from "./b2b-calendar";

/** Planning targets, not dispatch limits. No provider or database calls. */
export const growthCapacity={
 business:{research:1000,email:1000},
 space:{research:1000,email:1000},
} as const;
export const totalEmailTarget=growthCapacity.business.email+growthCapacity.space.email;
export const totalResearchTarget=growthCapacity.business.research+growthCapacity.space.research;
export const spaceResearchSegments=[
 {id:"real-estate",label:"Emlak ofisleri ve danışmanları",useCase:"Boş konutların sanal mobilyalanması, ilan görselleri"},
 {id:"developers",label:"Müteahhitler ve konut geliştiricileri",useCase:"Proje ve örnek daire sunumları"},
 {id:"architects",label:"Mimarlar ve mimarlık ofisleri",useCase:"Tasarım alternatifleri ve müşteri sunumları"},
 {id:"interior-design",label:"İç mimarlar ve dekorasyon firmaları",useCase:"İç mekân yerleşimi, stil ve malzeme alternatifleri"},
 {id:"property",label:"Gayrimenkul yönetim şirketleri",useCase:"Kiralama öncesi mekân görselleştirme"},
 {id:"retail",label:"Mağaza ve ticari mekân işletmeleri",useCase:"Mağaza, showroom ve ürün yerleşim tasarımı"},
 {id:"hospitality",label:"Otel ve konaklama işletmeleri",useCase:"Oda, lobi ve ortak alan konseptleri"},
 {id:"landscape",label:"Peyzaj ve dış mekân tasarımcıları",useCase:"Bahçe, teras ve dış mekân görselleştirme"},
] as const;
export function dualGrowthPlan(day:string){
 const date=Date.parse(day+"T00:00:00Z");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(date)||new Date(date).toISOString().slice(0,10)!==day)throw Error("Invalid planning date");
 const offset=Math.floor((date-Date.parse("2026-12-29T00:00:00Z"))/86400000);
 const cycle=((offset%64)+64)%64;
 const marketIndex=cycle%8;
 return {
 business:{...dailySelection(day),...growthCapacity.business},
 space:{market:b2bMarkets[marketIndex],segment:spaceResearchSegments[(Math.floor(cycle/8)+marketIndex)%8],...growthCapacity.space},
 };
}
export function capacityForDays(days:number){
 if(!Number.isInteger(days)||days<1||days>31)throw Error("Invalid month length");
 return {research:totalResearchTarget*days,email:totalEmailTarget*days};
}
