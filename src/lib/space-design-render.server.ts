import "server-only";
import sharp from "sharp";
import {spaceDeliveryDimensions,type SpaceDeliverableId} from "./space-design-delivery";
export async function renderSpaceImage(source:Buffer,id:SpaceDeliverableId){
 if(!["hd","2k","4k"].includes(id)||source.length<1||source.length>25000000)throw new Error("Invalid image export");
 const image=sharp(source,{limitInputPixels:24000000});
 const meta=await image.metadata();
 if(!meta.width||!meta.height||!["jpeg","png","webp"].includes(meta.format||"")||(meta.pages??1)!==1)throw new Error("Invalid source image");
 const rotated=[5,6,7,8].includes(meta.orientation??1);
 const dimensions=spaceDeliveryDimensions(id,rotated?meta.height:meta.width,rotated?meta.width:meta.height);
 const result=await image.autoOrient().resize(dimensions.width,dimensions.height,{fit:"fill",kernel:"lanczos3"}).flatten({background:"#ffffff"}).jpeg({quality:94,mozjpeg:true}).toBuffer({resolveWithObject:true});
 return {bytes:result.data,width:result.info.width,height:result.info.height,mime:"image/jpeg",upscaled:dimensions.upscaled,method:"standard-resampling" as const};
}
// Internal renderer only. Call exclusively with a private authorized source in a settled-credit delivery workflow.
