export const spaceMarkets = [
 {id:"US",currency:"USD",name:"United States",styles:["Contemporary","Transitional","Modern farmhouse"]},
 {id:"GB",currency:"GBP",name:"United Kingdom",styles:["Contemporary","Classic","Industrial"]},
 {id:"DE",currency:"EUR",name:"Germany",styles:["Bauhaus","Minimalist","Scandinavian"]},
 {id:"FR",currency:"EUR",name:"France",styles:["Parisian classic","Contemporary","Art Deco"]},
 {id:"ES",currency:"EUR",name:"Spain",styles:["Mediterranean","Contemporary","Natural"]},
 {id:"TR",currency:"TRY",name:"Türkiye",styles:["Contemporary","Classic","Mediterranean"]},
 {id:"AE",currency:"AED",name:"United Arab Emirates",styles:["Contemporary luxury","Modern Arabic","Minimalist"]},
 {id:"QA",currency:"QAR",name:"Qatar",styles:["Contemporary luxury","Modern Arabic","Natural"]},
 {id:"SA",currency:"SAR",name:"Saudi Arabia",styles:["Modern Arabic","Contemporary luxury","Classic"]},
 {id:"CN",currency:"CNY",name:"China",styles:["Modern Chinese","Minimalist","Contemporary"]},
 {id:"HK",currency:"HKD",name:"Hong Kong",styles:["Compact modern","Minimalist","Contemporary"]},
 {id:"SG",currency:"SGD",name:"Singapore",styles:["Tropical modern","Compact modern","Contemporary"]}
] as const;
export function marketDesignPrompt(market:string,style:string){const m=spaceMarkets.find(v=>v.id===market);return m&&m.styles.some(v=>v===style)? "Optional regional aesthetic: "+style+". Treat this as a visual preference, not a claim about local popularity or building compliance.":"";}
