import {createHash} from "node:crypto";
import sharp from "sharp";
import {z} from "zod";
const uuid=z.string().uuid(),hash=z.string().regex(/^[a-f0-9]{64}$/);
export const productReferenceIdentity=z.strictObject({mediaId:uuid,sha256:hash,version:z.number().int().positive()});
export type ProductReferenceIdentity=z.infer<typeof productReferenceIdentity>;
export function bindProductPlan(base:string,kind:"image"|"video",productId:string,raw:unknown){
 const ref=productReferenceIdentity.parse(raw);
 hash.parse(base);uuid.parse(productId);
 return createHash("sha256").update(JSON.stringify({version:"business-product-plan-v1",kind,base,productId,mediaId:ref.mediaId,sha256:ref.sha256,referenceVersion:ref.version})).digest("hex");
}
export const PRODUCT_REFERENCE_MAX_BYTES=10000000;
const mimeFormat={"image/png":"png","image/jpeg":"jpeg","image/webp":"webp"} as const;
export async function verifyProductReferenceBytes(bytes:Buffer,input:{expectedSha256:string;expectedBytes:number;mime:string}){
 const format=mimeFormat[input.mime as keyof typeof mimeFormat];
 if(!format||!hash.safeParse(input.expectedSha256).success||!Number.isSafeInteger(input.expectedBytes)||input.expectedBytes<=0||input.expectedBytes>PRODUCT_REFERENCE_MAX_BYTES||!Buffer.isBuffer(bytes)||bytes.length!==input.expectedBytes)throw Error("product_reference_file_invalid");
 const digest=createHash("sha256").update(bytes).digest("hex");
 if(digest!==input.expectedSha256)throw Error("product_reference_hash_mismatch");
 const image=sharp(bytes,{limitInputPixels:4194304,failOn:"warning"});
 const meta=await image.metadata();
 if(meta.format!==format||!meta.width||!meta.height||meta.width<64||meta.height<64||(meta.pages??1)!==1||meta.width*meta.height>4194304)throw Error("product_reference_format_invalid");
 const decoded=await image.raw().toBuffer({resolveWithObject:true});
 if(decoded.info.width!==meta.width||decoded.info.height!==meta.height||decoded.data.length!==meta.width*meta.height*decoded.info.channels)throw Error("product_reference_decode_incomplete");
 return {sha256:digest,byteLength:bytes.length,width:meta.width,height:meta.height,mime:input.mime,technicalFileVerified:true as const,providerUseEnabled:false as const};
}
