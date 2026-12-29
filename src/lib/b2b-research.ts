export const b2bMarkets = [
 {id:"TR",label:"İstanbul, Türkiye",coordinate:"41.0082,28.9784,40"},
 {id:"US",label:"New York, ABD",coordinate:"40.7128,-74.0060,40"},
 {id:"GB",label:"Londra, İngiltere",coordinate:"51.5074,-0.1278,40"},
 {id:"DE",label:"Berlin, Almanya",coordinate:"52.5200,13.4050,40"},
 {id:"AE",label:"Dubai, BAE",coordinate:"25.2048,55.2708,40"},
 {id:"QA",label:"Doha, Katar",coordinate:"25.2854,51.5310,25"},
 {id:"SG",label:"Singapur",coordinate:"1.3521,103.8198,25"},
 {id:"CA",label:"Toronto, Kanada",coordinate:"43.6532,-79.3832,40"}
] as const;
export const b2bSectors = [
 {id:"cosmetics_store",label:"Kozmetik",service:"Ürün görseli ve reklam videosu"},
 {id:"clothing_store",label:"Moda",service:"Ürün kataloğu ve reklam görseli"},
 {id:"furniture_store",label:"Mobilya",service:"Ürün görselleştirme"},
 {id:"advertising_agency",label:"Ajans",service:"Kreatif üretim desteği"},
 {id:"real_estate_agency",label:"Emlak",service:"Tanıtım videosu"},
 {id:"hotel",label:"Turizm",service:"Marka ve tanıtım içeriği"}
] as const;
export type BusinessResearchRow={placeId:string;name:string;category:string;country:string;city:string;website:string|null;service:string;permission:"not_established"};
const rec=(x:unknown):Record<string,unknown>=>x&&typeof x==="object"&&!Array.isArray(x)?x as Record<string,unknown>:{};
const str=(x:unknown,n=300)=>typeof x==="string"?x.trim().slice(0,n):"";
function website(x:unknown){try{const u=new URL(str(x,2048));if(!["https:","http:"].includes(u.protocol)||u.username||u.password)return null;return u.origin;}catch{return null;}}
export function parseBusinessResearch(raw:unknown,market:string,sector:string,limit:number){
 const category=b2bSectors.find(s=>s.id===sector);
 if(!category)throw Error("unverified_provider_response");
 return parseScopedBusinessResearch(raw,market,category,limit);
}
export function parseScopedBusinessResearch(raw:unknown,market:string,category:{id:string;service:string},limit:number){
 const top=rec(raw),task=Array.isArray(top.tasks)&&top.tasks.length===1?rec(top.tasks[0]):{};
 const config=b2bMarkets.find(m=>m.id===market),sector=category.id;
 const data=rec(task.data);
 if(!config||!Number.isInteger(limit)||limit<1||limit>1000||top.status_code!==20000||task.status_code!==20000||data.location_coordinate!==config.coordinate||!Array.isArray(data.categories)||data.categories.length!==1||data.categories[0]!==sector||data.limit!==limit||!Array.isArray(task.result)||task.result.length!==1)throw Error("unverified_provider_response");
 const result=rec(task.result[0]);if(!Array.isArray(result.items)||result.items.length>limit)throw Error("unverified_provider_items");
 const rows=new Map<string,BusinessResearchRow>();
 for(const item of result.items){const r=rec(item),a=rec(r.address_info),id=str(r.place_id),name=str(r.title);if(r.type!=="business_listing"||!id||!name||a.country_code!==market||!Array.isArray(r.category_ids)||!r.category_ids.includes(sector))continue;
 rows.set(id,{placeId:id,name,category:str(r.category),country:market,city:str(a.city),website:website(r.url),service:category.service,permission:"not_established"});}
 const cost=typeof task.cost==="number"&&Number.isFinite(task.cost)&&task.cost>=0?task.cost:null;
 return {rows:[...rows.values()],providerCostUsd:cost,providerTaskId:str(task.id),requested:limit,received:result.items.length,source:"DataForSEO Business Listings"};
}

/** Separate provider listings from research candidates. No marketing consent or website ownership inferred. */
const primaryCategories:Record<string,readonly string[]> = {
 cosmetics_store:["cosmetics store","perfume store","beauty supply store","kozmetik mağazası","parfümeri"],
 clothing_store:["clothing store","women's clothing store","men's clothing store","boutique","children's clothing store","giyim mağazası"],
 furniture_store:["furniture store","office furniture store","bedroom furniture store","mobilya mağazası"],
 advertising_agency:["advertising agency","marketing agency","digital marketing agency","reklam ajansı"],
 real_estate_agency:["real estate agency","commercial real estate agency","real estate agent","emlak ofisi"],
 hotel:["hotel","resort hotel","boutique hotel","otel"]
};
const normalize=(s:string)=>s.normalize("NFKC").trim().toLowerCase().replace(/\s+/g," ");
const sharedDomains=["instagram.com","facebook.com","fb.com","tiktok.com","x.com","twitter.com","linkedin.com","youtube.com","google.com","maps.app.goo.gl","linktr.ee","wa.me","whatsapp.com","trendyol.com","amazon.com","etsy.com","wixsite.com","wordpress.com","shopify.com","myshopify.com","blogspot.com","bit.ly"];
function companyHost(value:string|null){
 if(!value)return null;
 try{const u=new URL(value);const host=u.hostname.toLowerCase().replace(/^www\./,"").replace(/\.$/,"");
 if(!["https:","http:"].includes(u.protocol)||u.username||u.password||u.port||!host.includes(".")||/^[\d.]+$/.test(host)||host.endsWith(".local")||sharedDomains.some(d=>host===d||host.endsWith("."+d)))return null;
 return host;
 }catch{return null;}
}
export type CompanyCandidate=BusinessResearchRow&{key:string;domain:string;branches:number;locations:string[];placeIds:string[]};
export function qualifyBusinessResearch(rows:BusinessResearchRow[],sector:string){
 return qualifyScopedBusinessResearch(rows,primaryCategories[sector]??[]);
}
export function qualifyScopedBusinessResearch(rows:BusinessResearchRow[],categorySet:readonly string[]){
 const accepted=new Map<string,CompanyCandidate>();const review:BusinessResearchRow[]=[];const excluded:BusinessResearchRow[]=[];
 const seen=new Set<string>();let duplicatePlaces=0,duplicateBranches=0;
 for(const row of rows){
  if(seen.has(row.placeId)){duplicatePlaces++;continue;}seen.add(row.placeId);
  if(!categorySet.includes(normalize(row.category))){excluded.push(row);continue;}
  const domain=companyHost(row.website);
  if(!domain){review.push(row);continue;}
  // Same host (www/scheme normalized), within country, is a company candidate, not verified legal identity.
  const key=row.country+":"+domain,prior=accepted.get(key);
  if(prior){prior.branches++;duplicateBranches++;prior.placeIds.push(row.placeId);if(row.city&&!prior.locations.includes(row.city))prior.locations.push(row.city);if(row.name.length<prior.name.length)prior.name=row.name;continue;}
  accepted.set(key,{...row,key,domain,branches:1,locations:row.city?[row.city]:[],placeIds:[row.placeId]});
 }
 return {companies:[...accepted.values()].sort((a,b)=>a.name.localeCompare(b.name,"tr")),review,excluded,duplicateBranches,duplicatePlaces,rawCount:rows.length};
}
