import {z} from "zod";
const sharp:typeof import("sharp").default=require("sharp");
const coordinate=z.number().finite().min(0).max(1);
const point=z.strictObject({x:coordinate,y:coordinate});
export const ImageMaskStroke=z.strictObject({radius:z.number().finite().min(.005).max(.12),points:z.array(point).min(1).max(128)});
export const ImageMaskSelection=z.array(ImageMaskStroke).min(1).max(32).refine(strokes=>strokes.reduce((n,s)=>n+s.points.length,0)<=1024,"Mask point limit");
export type ImageMaskSelection=z.infer<typeof ImageMaskSelection>;
// All SVG data below is generated from validated numbers, never supplied markup.
export async function rasterizeImageMask(width:number,height:number,raw:unknown){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>4096||height>4096||width*height>16777216)throw Error("mask_geometry");
 const strokes=ImageMaskSelection.parse(raw),n=(v:number)=>v.toFixed(3);
 const elements=strokes.map(s=>{
  const radius=s.radius*Math.min(width,height),points=s.points.map(p=>[n(p.x*width),n(p.y*height)]);
  if(points.length===1)return '<circle cx="'+points[0][0]+'" cy="'+points[0][1]+'" r="'+n(radius)+'" fill="white"/>';
  return '<polyline points="'+points.map(p=>p.join(",")).join(" ")+'" fill="none" stroke="white" stroke-width="'+n(2*radius)+'" stroke-linecap="round" stroke-linejoin="round"/>';
 }).join("");
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'"><rect width="100%" height="100%" fill="black"/>'+elements+'</svg>';
 const data=await sharp(Buffer.from(svg),{limitInputPixels:16777216}).removeAlpha().greyscale().threshold(128).raw().toBuffer();
 let selected=0;for(const pixel of data)if(pixel===255)selected++;
 if(data.length!==width*height||selected===0||selected===data.length)throw Error("mask_empty_or_full");
 const png=await sharp(data,{raw:{width,height,channels:1}}).png().toBuffer();
 if(png.length>12582912)throw Error("mask_size");
 return {png,selectedPixels:selected,totalPixels:data.length};
}
