import {spaceMarkets} from "./space-design-markets";
export type SpaceCostLine={name:string;quantity:number;unitMinor:number|null;currency:string;source:"user"|"retailer"|"unknown";sourceUrl?:string;observedAt?:string};
export function calculateSpaceCosts(market:string,lines:SpaceCostLine[],deliveryMinor:number|null=null,installationMinor:number|null=null){
 const currency=spaceMarkets.find(m=>m.id===market)?.currency;
 if(!currency)throw new Error("Select a market");
 let subtotalMinor=0,unpriced=0;
 for(const line of lines){
  if(line.currency!==currency||!Number.isSafeInteger(line.quantity)||line.quantity<1||line.quantity>10000)throw new Error("Invalid quantity or currency");
  if(line.unitMinor===null){unpriced++;continue;}
  if(line.source==="unknown"||!Number.isSafeInteger(line.unitMinor)||line.unitMinor<0)throw new Error("Invalid price");
  if(line.source==="retailer"&&(!line.sourceUrl||!/^https:\/\//i.test(line.sourceUrl)||!line.observedAt||!Number.isFinite(Date.parse(line.observedAt))))throw new Error("Missing price provenance");
  subtotalMinor+=line.quantity*line.unitMinor;
  if(!Number.isSafeInteger(subtotalMinor))throw new Error("Estimate too large");
 }
 for(const fee of [deliveryMinor,installationMinor])if(fee!==null&&(!Number.isSafeInteger(fee)||fee<0))throw new Error("Invalid fee");
 const knownTotalMinor=subtotalMinor+(deliveryMinor??0)+(installationMinor??0);
 if(!Number.isSafeInteger(knownTotalMinor))throw new Error("Estimate too large");
 return {currency,subtotalMinor,knownTotalMinor,unpriced,complete:lines.length>0&&unpriced===0&&deliveryMinor!==null&&installationMinor!==null,taxIncluded:false as const};
}
export function formatSpaceCost(minor:number,currency:string,locale:string){return new Intl.NumberFormat(locale,{style:"currency",currency}).format(minor/100);}
