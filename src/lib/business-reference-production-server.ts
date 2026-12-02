import "server-only";
import {z} from "zod";
import {readBusinessProductReference,readBusinessCharacterReference} from "@/lib/business-product-reference-server";
import {referenceProductionPlan} from "@/lib/business-reference-production";
const uuid=z.string().uuid();
const schema=z.strictObject({brandId:uuid,kind:z.enum(["image","video"]),prompt:z.string().trim().min(10).max(1500),aspect:z.enum(["1:1","16:9","9:16"]),duration:z.number().int().min(5).max(30).optional(),productId:uuid.optional(),character:z.strictObject({id:uuid,mediaId:uuid}).optional()});
export async function prepareOwnedBusinessReferences(owner:string,raw:unknown){
 const a=schema.parse(raw);
 if(!a.productId&&!a.character)throw Error("reference_required");
 const refs=[],files:Buffer[]=[];
 // Same order as immutable reference plan: character, then product.
 if(a.character){const r=await readBusinessCharacterReference(owner,a.brandId,a.character.id,a.character.mediaId);refs.push({role:"character",...r.reference,mime:r.proof.mime,byteLength:r.proof.byteLength});files.push(r.bytes)}
 if(a.productId){const r=await readBusinessProductReference(owner,a.brandId,a.productId);refs.push({role:"product",...r.reference,mime:r.proof.mime,byteLength:r.proof.byteLength});files.push(r.bytes)}
 const {productId,character,...input}=a;
 const plan=referenceProductionPlan({owner,...input,references:refs});
 return {plan,files,dispatchEnabled:false as const};
}
