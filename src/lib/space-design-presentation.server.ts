import "server-only";
import sharp from "sharp";
import {normalizeSpacePresentation,type SpacePresentationMetadata} from "./space-design-delivery";
import {assembleSpacePresentationPdf} from "./space-design-pdf.server";
const labels:Record<string,[string,string,string]>={
 en:["Original","AI design concept","Illustrative AI visualization"],
 tr:["Orijinal","AI tasarım konsepti","Temsili yapay zekâ görselleştirmesi"],
 de:["Original","KI-Designkonzept","Illustrative KI-Visualisierung"],
 fr:["Original","Concept IA","Visualisation IA illustrative"],
 es:["Original","Concepto IA","Visualización IA ilustrativa"],
 ar:["الأصل","تصميم بالذكاء الاصطناعي","تصور توضيحي بالذكاء الاصطناعي"],
 zh:["原始照片","AI设计概念","AI示意效果图"]
};
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]!));
async function panel(bytes:Buffer,width:number,height:number){
 if(!bytes.length||bytes.length>25000000)throw new Error("Invalid presentation image");
 return sharp(bytes,{limitInputPixels:24000000}).autoOrient().resize(width,height,{fit:"contain",background:"#f1f3f5"}).flatten({background:"#f1f3f5"}).png().toBuffer();
}
export async function renderSpacePresentation(input:SpacePresentationMetadata,views:{original:Buffer;design:Buffer;label:string}[],logo?:Buffer){
 if(!views.length||views.length>24)throw new Error("Invalid view count");
 const m=normalizeSpacePresentation(input),l=labels[m.language]||labels.en;
 const pages:Buffer[]=[];
 const brand=logo?await panel(logo,220,100):null;
 for(const [i,v] of views.entries()){
 const heading=esc(m.projectTitle||m.brandName||"Space Design");
 const details=esc([m.spaceType,m.area,m.style,m.level,v.label.slice(0,80)].filter(Boolean).join(" · "));
 const svg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1754" height="1240"><rect width="1754" height="1240" fill="white"/><g font-family="sans-serif" fill="#17212c"><text x="64" y="100" font-size="42" font-weight="bold">'+heading+'</text><text x="64" y="150" font-size="26">'+esc(m.brandName)+'</text><text x="64" y="215" font-size="24">'+details+'</text><text x="64" y="300" font-size="28">'+esc(l[0])+'</text><text x="907" y="300" font-size="28">'+esc(l[1])+'</text><text x="64" y="1160" font-size="24">'+esc(l[2])+'</text><text x="1630" y="1160" font-size="24">'+(i+1)+' / '+views.length+'</text></g></svg>');
 const layers=[{input:await panel(v.original,783,750),left:64,top:330},{input:await panel(v.design,783,750),left:907,top:330}];
 if(brand)layers.push({input:brand,left:1470,top:40});
 pages.push(await sharp(svg).composite(layers).png().toBuffer());
 }
 return assembleSpacePresentationPdf(pages);
}
// Internal renderer only. Never expose output before authorized credit settlement.
