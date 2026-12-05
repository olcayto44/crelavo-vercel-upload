export const creativePackages=[
 {id:"starter",name:"Starter",images:10,videos:5,price:99,minSeconds:5,maxSeconds:10,brands:1,ambassadors:0,revisions:1},
 {id:"growth",name:"Growth",images:20,videos:10,price:199,minSeconds:10,maxSeconds:15,brands:3,ambassadors:1,revisions:2},
 {id:"premium",name:"Premium",images:40,videos:20,price:349,minSeconds:15,maxSeconds:30,brands:5,ambassadors:3,revisions:2}
] as const;
export function getCreativePackage(id:unknown){return typeof id==="string"?creativePackages.find(p=>p.id===id)??null:null;}
export type CreativeBilling="monthly"|"annual";
export function getCreativeBilling(value:unknown):CreativeBilling|null{return value==="monthly"||value==="annual"?value:null;}
export const PREMIUM_ANNUAL_USD=2500;
export type CreativePricePackage={id:typeof creativePackages[number]["id"];price:number};
export function creativeBudget(pack:CreativePricePackage,billing:CreativeBilling,discount=20){const monthlyCents=Math.round(pack.price*100);const totalCents=billing==="annual"?(pack.id==="premium"?PREMIUM_ANNUAL_USD*100:Math.round(monthlyCents*12*(100-discount)/100)):monthlyCents;return {totalUSD:totalCents/100,monthlyUSD:totalCents/(billing==="annual"?1200:100),discountPercent:billing==="annual"?Math.round((1-totalCents/(monthlyCents*12))*10000)/100:0};}
