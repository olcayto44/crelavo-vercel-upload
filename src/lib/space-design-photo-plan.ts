import {resolveSpaceConfiguration} from "./space-design-public-config.ts";
import type {SpaceDelivery} from "./space-design-product.ts";
import {spaceDeliverySpec} from "./space-design-product.ts";
export const SPACE_SOURCE_LIMIT=6;
export const SPACE_SOURCE_FILE_BYTES=12*1024*1024;
export const SPACE_SOURCE_PIXELS=18_000_000;
export const SPACE_SOURCE_TOTAL_PIXELS=48_000_000;
export type SpacePhotoConfiguration=ReturnType<typeof resolveSpaceConfiguration>;
export type SpacePhotoPlan={id:string;name:string;width:number;height:number;configuration:SpacePhotoConfiguration;preferences?:{keep:string;replace:string;brandColors:string;market:string;regionalStyle:string}};
export function validateSpaceSource(file:{size:number;type:string},width:number,height:number,existingPixels=0){
 if(!["image/png","image/jpeg","image/webp"].includes(file.type)||!Number.isSafeInteger(file.size)||file.size<1||file.size>SPACE_SOURCE_FILE_BYTES)return false;
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width/height<0.5||width/height>2||width*height>SPACE_SOURCE_PIXELS)return false;
 return Number.isSafeInteger(existingPixels)&&existingPixels>=0&&existingPixels+width*height<=SPACE_SOURCE_TOTAL_PIXELS;
}
export function spaceBatchDelivery(choice:SpaceDelivery,photos:readonly SpacePhotoPlan[]){
 const sourceCount=photos.length;
 const spec=spaceDeliverySpec(choice);
 if(!sourceCount)return {...spec,sourceCount,valid:true,reason:null};
 const same=photos.every(p=>JSON.stringify(p.configuration)===JSON.stringify(photos[0].configuration));
 if(choice.output==="views"&&(sourceCount<2||sourceCount>SPACE_SOURCE_LIMIT||!same||sourceCount!==choice.views))return {...spec,sourceCount,valid:false,reason:"same_space_views" as const};
 const count=choice.output==="video"||choice.output==="presentation"?1:choice.output==="views"?sourceCount:spec.count*sourceCount;
 return {...spec,count,sourceCount,valid:true,reason:null};
}
