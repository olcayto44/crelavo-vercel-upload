export const creativePackages=[
 {id:"starter",name:"Starter",images:10,videos:5,price:99,minSeconds:5,maxSeconds:10,brands:1,ambassadors:0,revisions:1},
 {id:"growth",name:"Growth",images:20,videos:10,price:199,minSeconds:10,maxSeconds:15,brands:3,ambassadors:1,revisions:2},
 {id:"premium",name:"Premium",images:40,videos:20,price:349,minSeconds:15,maxSeconds:30,brands:5,ambassadors:3,revisions:2}
] as const;
export function getCreativePackage(id:unknown){return typeof id==="string"?creativePackages.find(p=>p.id===id)??null:null;}
export type CreativeBilling="monthly"|"annual";
export function getCreativeBilling(value:unknown):CreativeBilling|null{return value==="monthly"||value==="annual"?value:null;}
export function creativeBudget(price:number,billing:CreativeBilling){const monthlyCents=price*100;const totalCents=billing==="annual"?monthlyCents*12*4/5:monthlyCents;return {totalUSD:totalCents/100,monthlyUSD:totalCents/(billing==="annual"?1200:100)};}
