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
// Raster text uses Pango wrapping and fitting, keeping text inside its own region.
export async function fitSpacePresentationText(value:string,width:number,height:number,font:string,rtl=false){
 const text=value.trim();
 if(!text)return null;
 const options={text:'<span foreground="#17212c">'+esc(text)+'</span>',font,width,rgba:true,wrap:"word-char" as const,align:rtl?"right" as const:"left" as const};
 let image=await sharp({text:{...options,dpi:72}}).png().toBuffer({resolveWithObject:true});
 if(image.info.height>height)image=await sharp({text:{...options,height}}).png().toBuffer({resolveWithObject:true});
 if(image.info.width>width||image.info.height>height)throw Error("presentation_text_overflow");
 return {input:image.data,width:image.info.width,height:image.info.height};
}
export async function renderSpacePresentation(input:SpacePresentationMetadata,views:{original:Buffer;design:Buffer;label:string}[],logo?:Buffer){
 if(!views.length||views.length>24)throw new Error("Invalid view count");
 const m=normalizeSpacePresentation(input),l=labels[m.language]||labels.en,rtl=m.language==="ar";
 const pages:Buffer[]=[];
 const brand=logo?await panel(logo,220,100):null;
 for(const [i,v] of views.entries()){
  const heading=m.projectTitle||m.brandName||"Space Design";
  const details=[m.spaceType,m.area,m.style,m.level,v.label.replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,80)].filter(Boolean).join(" · ");
  const layers:{input:Buffer;left:number;top:number}[]=[
   {input:await panel(v.original,783,750),left:64,top:330},
   {input:await panel(v.design,783,750),left:907,top:330}
  ];
  const text=async(value:string,left:number,top:number,width:number,height:number,font:string,right=rtl)=>{
   const fitted=await fitSpacePresentationText(value,width,height,font,right);
   if(fitted)layers.push({input:fitted.input,left:right?left+width-fitted.width:left,top});
  };
  const headerWidth=brand?1360:1626;
  await text(heading,64,40,headerWidth,85,"sans bold 42");
  await text(m.brandName,64,133,headerWidth,45,"sans 26");
  await text(details,64,190,1626,69,"sans 24");
  await text(l[0],64,278,783,40,"sans 28");
  await text(l[1],907,278,783,40,"sans 28");
  await text(l[2],64,1128,1440,52,"sans 24");
  await text((i+1)+" / "+views.length,1530,1128,160,52,"sans 24",true);
  if(brand)layers.push({input:brand,left:1470,top:40});
  pages.push(await sharp({create:{width:1754,height:1240,channels:3,background:"#ffffff"}}).composite(layers).png().toBuffer());
 }
 return assembleSpacePresentationPdf(pages);
}
// Internal renderer only. Never expose output before authorized credit settlement.
