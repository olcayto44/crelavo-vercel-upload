export const creativePackages=[
 {id:"starter",name:"Starter",images:10,videos:5,price:199},
 {id:"growth",name:"Growth",images:20,videos:10,price:399},
 {id:"premium",name:"Premium",images:40,videos:20,price:699}
] as const;
export function getCreativePackage(id:unknown){return typeof id==="string"?creativePackages.find(p=>p.id===id)??null:null;}
