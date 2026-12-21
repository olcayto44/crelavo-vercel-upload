import {packageCopy} from "./package-copy";
import type {SupportedLanguage} from "./i18n";

export const businessTitle = "Crelavo Business — Marketing & Growth";
export const agencyName = "Agency & Enterprise";
export const plans = [
  {name:"Starter", price:99, images:10, videos:5, duration:"5–10", brands:1, characters:0, revisions:1},
  {name:"Growth", price:199, images:20, videos:10, duration:"10–15", brands:3, characters:1, revisions:2},
  {name:"Premium", price:349, images:40, videos:20, duration:"15–20", brands:5, characters:2, revisions:3}
] as const;

export function campaignPackages(language:SupportedLanguage) {
  const copy=packageCopy[language];
  return plans.map(p=>({
    name:p.name,
    monthly:"$"+p.price+" / "+copy.month,
    annual:"$"+(p.price*12*80/100).toFixed(2)+" / "+copy.year,
    values:[p.images,p.videos,p.duration+" "+copy.seconds,p.images+p.videos,p.brands,p.characters,p.revisions]
  }));
}

export function packageMail(market:string) {
  const language = market==="TR" ? "tr" : market==="DE" ? "de" :
    ["AE","QA"].includes(market) ? "ar" : "en";
  const copy=packageCopy[language];
  const offers=campaignPackages(language).map(p=>[
    p.name+" — "+p.monthly+" · "+p.annual,
    ...copy.labels.map((label,i)=>label+": "+p.values[i])
  ].join("\n"));
  const link="https://www.crelavo.com"+(language==="tr"?"/tr/pricing":"/pricing?lang="+language)+"#production-packages";
  return {subject:businessTitle+" | "+copy.title,body:[
    copy.intro,copy.discount,...offers,agencyName+" — "+copy.custom+"\n"+copy.agency,
    copy.compare+"\n"+link,"Crelavo Business\nbusiness@crelavo.com"
  ].join("\n\n")};
}
