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

const marketLocales=["tr","de","fr","es","ar","zh"] as const;
const regionalLabels:Record<string,readonly string[]>={
 "Contemporary":["Çağdaş","Zeitgenössisch","Contemporain","Contemporáneo","معاصر","当代"],
 "Transitional":["Geçiş tarzı","Übergangsstil","Transitionnel","Transicional","انتقالي","过渡风格"],
 "Modern farmhouse":["Modern çiftlik evi","Modernes Landhaus","Maison de campagne moderne","Casa de campo moderna","بيت ريفي حديث","现代农舍风"],
 "Classic":["Klasik","Klassisch","Classique","Clásico","كلاسيكي","经典"],
 "Industrial":["Endüstriyel","Industriell","Industriel","Industrial","صناعي","工业风"],
 "Bauhaus":["Bauhaus","Bauhaus","Bauhaus","Bauhaus","باوهاوس","包豪斯"],
 "Minimalist":["Minimalist","Minimalistisch","Minimaliste","Minimalista","بسيط","极简"],
 "Scandinavian":["İskandinav","Skandinavisch","Scandinave","Escandinavo","إسكندنافي","北欧风"],
 "Parisian classic":["Paris klasiği","Pariser Klassik","Classique parisien","Clásico parisino","باريسي كلاسيكي","巴黎经典"],
 "Art Deco":["Art Deco","Art déco","Art déco","Art déco","آرت ديكو","装饰艺术"],
 "Mediterranean":["Akdeniz","Mediterran","Méditerranéen","Mediterráneo","متوسطي","地中海风"],
 "Natural":["Doğal","Natürlich","Naturel","Natural","طبيعي","自然风"],
 "Contemporary luxury":["Çağdaş lüks","Zeitgenössischer Luxus","Luxe contemporain","Lujo contemporáneo","فخامة معاصرة","当代奢华"],
 "Modern Arabic":["Modern Arap","Modern-arabisch","Arabe moderne","Árabe moderno","عربي حديث","现代阿拉伯风"],
 "Modern Chinese":["Modern Çin","Modern-chinesisch","Chinois moderne","Chino moderno","صيني حديث","现代中式"],
 "Compact modern":["Kompakt modern","Kompakt-modern","Moderne compact","Moderno compacto","حديث مدمج","紧凑现代"],
 "Tropical modern":["Tropikal modern","Modern-tropisch","Moderne tropical","Moderno tropical","استوائي حديث","现代热带风"]
};
const marketUi={
 target:["Target market","Hedef ülke","Zielmarkt","Marché cible","Mercado objetivo","السوق المستهدف","目标市场"],
 any:["Any market","Tüm ülkeler","Alle Märkte","Tous les marchés","Todos los mercados","جميع الأسواق","所有市场"],
 regional:["Regional style (optional)","Bölgesel tarz (isteğe bağlı)","Regionaler Stil (optional)","Style régional (facultatif)","Estilo regional (opcional)","النمط الإقليمي (اختياري)","地区风格（可选）"],
 none:["No regional preference","Bölgesel tercih yok","Keine regionale Präferenz","Aucune préférence régionale","Sin preferencia regional","لا تفضيل إقليمي","无地区偏好"]
} as const;
const localeIndex=(lang:string)=>marketLocales.findIndex(l=>l===lang);
export function spaceMarketText(lang:string,key:keyof typeof marketUi){return marketUi[key][localeIndex(lang)+1]??marketUi[key][0]}
export function spaceMarketStyleName(lang:string,style:string){return regionalLabels[style]?.[localeIndex(lang)]??style}
export function spaceMarketName(lang:string,id:string){
 const m=spaceMarkets.find(v=>v.id===id);if(!m)return id;
 try{return new Intl.DisplayNames([lang],{type:"region",fallback:"none"}).of(id)??m.name}catch{return m.name}
}
