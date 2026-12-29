import {dualGrowthPlan} from "./b2b-growth-plan";
import {parseScopedBusinessResearch,qualifyScopedBusinessResearch} from "./b2b-research";
import {safeCompanyWebsite} from "./b2b-display";

const specs={
 "real-estate":{category:"real_estate_agency",primary:["real estate agency","real estate agent","commercial real estate agency","emlak ofisi"]},
 developers:{category:"construction_company",primary:["construction company","inşaat şirketi"]},
 architects:{category:"architect",primary:["architect","architectural designer","architecture firm","mimar","mimarlık ofisi"]},
 "interior-design":{category:"interior_designer",primary:["interior designer","interior architect","iç mimar"]},
 property:{category:"property_management_company",primary:["property management company","gayrimenkul yönetim şirketi"]},
 retail:{category:"shopping_mall",primary:["shopping mall","alışveriş merkezi"]},
 hospitality:{category:"hotel",primary:["hotel","resort hotel","boutique hotel","otel"]},
 landscape:{category:"landscape_designer",primary:["landscape designer","landscape architect","peyzaj mimarı"]},
} as const;
export function spaceResearchSpec(day:string){
 const plan=dualGrowthPlan(day).space;
 return {...plan,...specs[plan.segment.id],day,limit:1000 as const};
}
const rec=(x:unknown):Record<string,unknown>=>x&&typeof x==="object"&&!Array.isArray(x)?x as Record<string,unknown>:{};
/** Provider IDs are candidates until confirmed by the free live category catalog. */
export function catalogHasCategory(raw:unknown,category:string){
 const top=rec(raw),task=Array.isArray(top.tasks)&&top.tasks.length===1?rec(top.tasks[0]):{};
 return top.status_code===20000&&top.cost===0&&task.status_code===20000&&task.cost===0&&Array.isArray(task.result)&&task.result_count===task.result.length&&task.result.some(x=>rec(x).category_name===category&&typeof rec(x).business_count==="number"&&Number(rec(x).business_count)>0);
}
export function parseSpaceReport(raw:unknown,day:string){
 const s=spaceResearchSpec(day);
 const result=parseScopedBusinessResearch(raw,s.market.id,{id:s.category,service:s.segment.useCase},s.limit);
 const q=qualifyScopedBusinessResearch(result.rows,s.primary);
 // Only public company identity; no contact details, consent, inferred email, or dispatch.
 const companies=q.companies.filter(c=>safeCompanyWebsite(c.domain)&&!c.name.includes("@")&&!c.city.includes("@")).map(c=>({
  company_key:c.key,name:c.name,domain:c.domain,city:c.city
 }));
 return {received:result.received,qualified:companies.length,providerCostUsd:result.providerCostUsd,companies};
}
