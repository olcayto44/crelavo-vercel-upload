// Shared catalog for the Space Design Studio. Existing staging IDs remain compatible.
export const spaceGroups = [
 {id:"residential",en:"Residential",tr:"Konut",types:["Apartment","Villa","House"],areas:["Living room","Bedroom","Dining room","Kitchen","Home office","Studio apartment","Balcony","Terrace"]},
 {id:"office",en:"Office",tr:"Ofis",types:["Office"],areas:["Open office","Meeting room","Reception","Home office"]},
 {id:"retail",en:"Retail",tr:"Mağaza",types:["Commercial unit","Clothing store","Supermarket","Boutique","Electronics store","Pharmacy"],areas:["Sales floor","Checkout area","Display window","Stockroom","Fitting room"]},
 {id:"hospitality",en:"Hospitality",tr:"Yeme içme ve konaklama",types:["Restaurant","Cafe","Hotel","Bakery"],areas:["Dining area","Service counter","Lobby","Guest room","Commercial kitchen"]},
 {id:"industrial",en:"Industrial",tr:"Endüstriyel",types:["Factory","Warehouse","Workshop"],areas:["Production floor","Storage area","Loading area","Staff area"]},
 {id:"outdoor",en:"Outdoor",tr:"Dış mekân",types:["Garden","Courtyard","Outdoor venue"],areas:["Garden","Patio","Terrace","Outdoor seating","Entrance"]},
 {id:"services",en:"Services",tr:"Hizmet işletmeleri",types:["Salon","Gym","Clinic","Showroom"],areas:["Reception","Service area","Waiting area","Training area","Display area"]}
] as const;
export const spaceStyles = ["Modern","Scandinavian","Warm minimalist","Contemporary luxury","Industrial","Classic","Mediterranean","Natural","Brand-led"] as const;
export function isSpaceSelection(property:string,room:string,style:string):boolean {
 return spaceGroups.some(group=>group.types.some(type=>type===property)&&group.areas.some(area=>area===room)) && spaceStyles.some(value=>value===style);
}
