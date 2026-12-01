import {createHash} from "node:crypto";
import sharp from "sharp";
export const BUSINESS_IMAGE_MAX_BYTES=12*1024*1024;
export const businessImageDimensions={"1:1":[1024,1024],"16:9":[1280,720],"4:3":[1152,864],"3:2":[1248,832],"2:3":[832,1248],"3:4":[864,1152],"9:16":[720,1280],"21:9":[1344,576]} as const;
export type BusinessImageAspect=keyof typeof businessImageDimensions;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function verifyBusinessImageArtifact(bytes:Buffer,input:{owner:string;jobId:string;aspect:BusinessImageAspect;providerSha256:string}){
 const size=businessImageDimensions[input.aspect];
 if(!uuid.test(input.owner)||!uuid.test(input.jobId)||!size||!Buffer.isBuffer(bytes)||bytes.length<32||bytes.length>BUSINESS_IMAGE_MAX_BYTES||!/^[a-f0-9]{64}$/.test(input.providerSha256))throw Error("invalid_image_artifact");
 if(createHash("sha256").update(bytes).digest("hex")!==input.providerSha256)throw Error("image_receipt_hash_mismatch");
 const image=sharp(bytes,{limitInputPixels:4194304,failOn:"warning"});
 const meta=await image.metadata();
 if(meta.format!=="png"||meta.width!==size[0]||meta.height!==size[1]||(meta.pages??1)!==1)throw Error("image_artifact_format_or_dimensions_mismatch");
 const decoded=await image.raw().toBuffer({resolveWithObject:true});
 if(decoded.info.width!==size[0]||decoded.info.height!==size[1]||decoded.data.length!==decoded.info.width*decoded.info.height*decoded.info.channels)throw Error("image_decode_incomplete");
 return {sha256:input.providerSha256,byteLength:bytes.length,width:size[0],height:size[1],aspect:input.aspect,object:input.owner+"/"+input.jobId+"/"+input.providerSha256+".png",technicalQualityVerified:true as const,privateStorageVerified:false as const,deliveryVerified:false as const};
}
