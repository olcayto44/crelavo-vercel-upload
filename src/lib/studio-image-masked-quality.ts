import {createHash} from "node:crypto";
import {z} from "zod";
const sharp:typeof import("sharp").default=require("sharp");
const sha=z.string().regex(/^[a-f0-9]{64}$/),hash=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
const spec=z.strictObject({sourceSha256:sha,maskSha256:sha,outputSha256:sha,width:z.number().int().min(64).max(4096),height:z.number().int().min(64).max(4096)});
// Technical quality signals only: do not claim semantic object removal or replacement.
export async function inspectMaskedImageChange(raw:unknown,source:Buffer,mask:Buffer,output:Buffer){
 const v=spec.parse(raw);
 if(v.width*v.height>4194304)throw Error("review_geometry");
 for(const [bytes,expected] of [[source,v.sourceSha256],[mask,v.maskSha256],[output,v.outputSha256]] as const){
  if(bytes.length<16||bytes.length>12582912||hash(bytes)!==expected)throw Error("review_integrity");
 }
 const images=[source,mask,output].map(b=>sharp(b,{limitInputPixels:4194304,failOn:"warning"}));
 const meta=await Promise.all(images.map(i=>i.metadata()));
 if(meta.some(m=>m.format!=="png"||m.width!==v.width||m.height!==v.height||(m.pages??1)!==1)||meta[1].hasAlpha)throw Error("review_geometry");
 const [a,m,b]=await Promise.all([images[0].toColourspace("srgb").ensureAlpha().raw().toBuffer(),images[1].greyscale().raw().toBuffer(),images[2].toColourspace("srgb").ensureAlpha().raw().toBuffer()]);
 if(a.length!==m.length*4||b.length!==a.length||m.length!==v.width*v.height)throw Error("review_decode");
 let selected=0,insideChanged=0,outsideChanged=0,insideError=0,outsideError=0;
 for(let i=0;i<m.length;i++){
  if(m[i]!==0&&m[i]!==255)throw Error("review_binary_mask");
  const j=i*4;
  // Compare premultiplied RGB plus alpha so invisible RGB differences do not count.
  const aa=a[j+3],ba=b[j+3];
  let diff=Math.abs(aa-ba);
  for(let c=0;c<3;c++)diff=Math.max(diff,Math.abs(a[j+c]*aa/255-b[j+c]*ba/255));
  if(m[i]===255){selected++;insideError+=diff;if(diff>12)insideChanged++;}
  else{outsideError+=diff;if(diff>12)outsideChanged++;}
 }
 const outside=m.length-selected;if(!selected||!outside)throw Error("review_empty_or_full");
 const round=(n:number)=>Math.round(n*1000000)/1000000;
 const changedInside=round(insideChanged/selected),changedOutside=round(outsideChanged/outside);
 // Provisional review thresholds, deliberately not an automatic delivery or billing decision.
 const state=changedInside===0?"no_visible_mask_change":changedOutside>.05?"outside_mask_change_review":"technical_review_candidate";
 return {state,sourceSha256:v.sourceSha256,maskSha256:v.maskSha256,outputSha256:v.outputSha256,width:v.width,height:v.height,selectedPixels:selected,changedInside,changedOutside,insideMeanMaxDifference:round(insideError/selected),outsideMeanMaxDifference:round(outsideError/outside),semanticReviewRequired:true,settlementReady:false as const,deliveryEnabled:false as const};
}
