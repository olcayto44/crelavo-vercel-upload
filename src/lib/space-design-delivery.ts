export const spaceDeliverables=[
 {id:"hd",format:"jpeg",longEdge:1920},
 {id:"2k",format:"jpeg",longEdge:2560},
 {id:"4k",format:"jpeg",longEdge:3840},
 {id:"presentation",format:"pdf",longEdge:null},
 {id:"transition",format:"mp4",longEdge:1920}
] as const;
export type SpaceDeliverableId=typeof spaceDeliverables[number]["id"];
export function spaceDeliveryDimensions(id:SpaceDeliverableId,width:number,height:number){
 const item=spaceDeliverables.find(v=>v.id===id);
 if(!item?.longEdge||!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1)throw new Error("Invalid image dimensions");
 const scale=item.longEdge/Math.max(width,height);
 return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale)),upscaled:scale>1};
}
export type SpacePresentationMetadata={projectTitle:string;brandName:string;spaceType:string;area:string;style:string;level:string;language:string};
export function normalizeSpacePresentation(input:SpacePresentationMetadata){
 const clean=(value:string,max:number)=>value.replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,max);
 return {projectTitle:clean(input.projectTitle,120),brandName:clean(input.brandName,100),spaceType:clean(input.spaceType,80),area:clean(input.area,80),style:clean(input.style,80),level:clean(input.level,40),language:["en","tr","de","fr","es","ar","zh"].includes(input.language)?input.language:"en"};
}
// This catalog does not authorize exports. Server-side credit settlement and private storage are required before delivery.
