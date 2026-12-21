import {creativePackages,creativeBudget} from "./ecommerce-creative-packages";
import {packageCopy} from "./package-copy";
import type {SupportedLanguage} from "./i18n";

export const businessTitle = "Crelavo Business — Marketing & Growth";
export const agencyName = "Agency & Enterprise";
export const plans = creativePackages.map(plan => ({
  ...plan, duration: plan.minSeconds+"–"+plan.maxSeconds, characters: plan.ambassadors
}));

export function campaignPackages(language:SupportedLanguage) {
  const copy=packageCopy[language];
  return plans.map(p=>({
    name:p.name,
    monthly:"$"+p.price+" / "+copy.month,
    annual:"$"+creativeBudget(p,"annual").totalUSD.toFixed(2)+" / "+copy.year,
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
  const link="https://www.crelavo.com/business?lang="+language;
  return {subject:businessTitle+" | "+copy.title,body:[
    copy.intro,copy.discount,...offers,agencyName+" — "+copy.custom+"\n"+copy.agency,
    copy.compare+"\n"+link,"Crelavo Business\nbusiness@crelavo.com"
  ].join("\n\n")};
}
