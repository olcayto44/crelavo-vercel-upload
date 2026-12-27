import "server-only";
import sharp from "sharp";
import {spaceDeliveryDimensions,type SpaceDeliverableId} from "./space-design-delivery";
import {spaceImageFormats,spaceOutputs,type SpaceDelivery} from "./space-design-product";
export async function renderSpaceImage(source:Buffer,id:SpaceDeliverableId,format:typeof spaceImageFormats[number]="JPG"){
 if(!spaceImageFormats.includes(format)||!["hd","2k","4k"].includes(id)||source.length<1||source.length>25000000)throw new Error("Invalid image export");
 const image=sharp(source,{limitInputPixels:24000000});
 const meta=await image.metadata();
 if(!meta.width||!meta.height||!["jpeg","png","webp"].includes(meta.format||"")||(meta.pages??1)!==1)throw new Error("Invalid source image");
 const rotated=[5,6,7,8].includes(meta.orientation??1);
 const dimensions=spaceDeliveryDimensions(id,rotated?meta.height:meta.width,rotated?meta.width:meta.height);
 const resized=image.autoOrient().resize(dimensions.width,dimensions.height,{fit:"fill",kernel:"lanczos3"}).flatten({background:"#ffffff"}).toColourspace("srgb");
 const result=await (format==="PNG"?resized.png({compressionLevel:6}):resized.jpeg({quality:94,mozjpeg:true})).toBuffer({resolveWithObject:true});
 return {bytes:result.data,width:result.info.width,height:result.info.height,mime:format==="PNG"?"image/png" as const:"image/jpeg" as const,upscaled:dimensions.upscaled,method:"standard-resampling" as const};
}
// Resolve the user's exact file choice without permitting PDF or video plans to be rendered as still images.
export function renderSpacePlannedImage(source:Buffer,choice:Pick<SpaceDelivery,"output"|"resolution"|"imageFormat">){
 if(!spaceOutputs.includes(choice.output)||choice.output==="video"||choice.output==="presentation")throw Error("Invalid still image plan");
 const id=choice.resolution==="HD"?"hd":choice.resolution==="2K"?"2k":choice.resolution==="4K"?"4k":null;
 if(!id)throw Error("Invalid resolution");
 return renderSpaceImage(source,id,choice.imageFormat);
}
// Internal renderer only. Call exclusively with a private authorized source in a settled-credit delivery workflow.
