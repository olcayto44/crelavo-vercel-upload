import "server-only";
import sharp from "sharp";
// The owner pilot and the billed worker must use the identical input frame.
// Padding is deliberately added outside the original image, then removed by exact coordinates.
export type SpaceEditFrame={sourceWidth:number;sourceHeight:number;canvasWidth:number;canvasHeight:number;left:number;top:number;width:number;height:number};
export function spaceEditFrame(width:number,height:number):SpaceEditFrame{
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>24000000||width/height<.5||width/height>2)throw Error("source_geometry");
 const ratio=width/height,canvasWidth=ratio>1.22?1536:1024,canvasHeight=ratio<.82?1536:1024;
 const scale=Math.min(canvasWidth/width,canvasHeight/height);
 const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
 return {sourceWidth:width,sourceHeight:height,canvasWidth,canvasHeight,left:Math.floor((canvasWidth-w)/2),top:Math.floor((canvasHeight-h)/2),width:w,height:h};
}
export async function prepareSpaceEditFrame(original:Buffer,maxPixels=24000000,allowedFormats:readonly string[]=["jpeg","png","webp"]){
 if(!Buffer.isBuffer(original)||!original.length||original.length>25000000)throw Error("source_geometry");
 const image=sharp(original,{limitInputPixels:maxPixels}),m=await image.metadata();
 if(!m.width||!m.height||!allowedFormats.includes(m.format||"")||(m.pages??1)!==1||m.width*m.height>maxPixels)throw Error("source_geometry");
 const swap=[5,6,7,8].includes(m.orientation??1);
 const frame=spaceEditFrame(swap?m.height:m.width,swap?m.width:m.height);
 const resized=await image.autoOrient().resize(frame.width,frame.height,{fit:"fill"}).flatten({background:"#888888"}).toColourspace("srgb").png().toBuffer();
 const input=await sharp(resized).extend({left:frame.left,top:frame.top,right:frame.canvasWidth-frame.left-frame.width,bottom:frame.canvasHeight-frame.top-frame.height,background:"#888888"}).png().toBuffer();
 return {input,frame};
}
// Altered padding can indicate the provider outpainted/reframed the photograph.
// Check substantial padding outside the source region, skipping boundary interpolation.
async function checkSpacePadding(output:Buffer,frame:SpaceEditFrame){
 const {canvasWidth:w,canvasHeight:h,left,top,width,height}=frame;
 if(left<6&&top<6&&w-left-width<6&&h-top-height<6)return;
 const {data,info}=await sharp(output,{limitInputPixels:2000000}).removeAlpha().toColourspace("srgb").raw().toBuffer({resolveWithObject:true});
 let checked=0,matching=0;
 for(let y=1;y<h;y+=4)for(let x=1;x<w;x+=4){
  if(!(x<left-3||x>=left+width+3||y<top-3||y>=top+height+3))continue;
  const i=(y*w+x)*info.channels;checked++;
  if(Math.abs(data[i]-136)<=32&&Math.abs(data[i+1]-136)<=32&&Math.abs(data[i+2]-136)<=32)matching++;
 }
 if(checked>=100&&matching/checked<.9)throw Error("generation_padding_changed");
}
export async function extractSpaceEditFrame(output:Buffer,frame:SpaceEditFrame){
 if(!Buffer.isBuffer(output)||!output.length||output.length>24000000)throw Error("invalid_generation_result");
 // Recompute geometry instead of trusting a mutable/provided crop rectangle.
 const expected=spaceEditFrame(frame.sourceWidth,frame.sourceHeight);
 if(Object.keys(expected).some(k=>expected[k as keyof SpaceEditFrame]!==frame[k as keyof SpaceEditFrame]))throw Error("invalid_generation_frame");
 const image=sharp(output,{limitInputPixels:2000000}),meta=await image.metadata();
 if(meta.format!=="png"||meta.width!==frame.canvasWidth||meta.height!==frame.canvasHeight||(meta.pages??1)!==1)throw Error("invalid_generation_dimensions");
 if(meta.hasAlpha){const stats=await image.stats();if(stats.channels[stats.channels.length-1]?.min!==255)throw Error("generation_transparency");}
 await checkSpacePadding(output,frame);
 const bytes=await image.extract({left:frame.left,top:frame.top,width:frame.width,height:frame.height}).removeAlpha().png().toBuffer();
 return bytes;
}
