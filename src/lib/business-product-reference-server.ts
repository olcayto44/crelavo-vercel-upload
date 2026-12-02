import "server-only";
import {supabaseAdmin} from "@/lib/supabase";
import {MODEL_MEDIA_BUCKET,modelAssetKey} from "@/lib/model-media-contract";
import {productReferenceIdentity,verifyProductReferenceBytes,PRODUCT_REFERENCE_MAX_BYTES} from "@/lib/business-product-reference";
export async function resolveBusinessProduct(owner:string,workspaceId:string,productId:string){
 const db=supabaseAdmin();
 const ref=await db.rpc("business_resolve_product",{p_user:owner,p_workspace:workspaceId,p_product:productId});
 if(ref.error||!Array.isArray(ref.data)||ref.data.length!==1)throw Error("product_reference_unverified");
 const a=ref.data[0],parsed=productReferenceIdentity.safeParse({mediaId:a.media_id,sha256:a.sha256,version:a.version});
 if(!parsed.success)throw Error("product_reference_unverified");
 return parsed.data;
}
// For a trusted test worker. No public URL, provider transfer, or paid call.
async function readVerifiedVisualReference(owner:string,resolve:()=>Promise<{mediaId:string;sha256:string;version:number}>){
 if(process.env.VERCEL_ENV==="production"||process.env.NEXT_PUBLIC_SUPABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||process.env.CRELAVO_BUSINESS_PRIVATE_STORAGE_TEST_ENABLED!=="1")throw Error("business_product_storage_disabled");
 const ref=await resolve(),db=supabaseAdmin();
 const asset=await db.from("model_media_assets").select("id,user_id,kind,mime,bytes,object_key,state,sha256").eq("id",ref.mediaId).eq("user_id",owner).maybeSingle();
 const a=asset.data;
 if(asset.error||!a||a.kind!=="image"||a.state!=="verified"||a.sha256!==ref.sha256||a.object_key!==modelAssetKey(owner,a.id)||!Number.isSafeInteger(a.bytes)||a.bytes<=0||a.bytes>PRODUCT_REFERENCE_MAX_BYTES)throw Error("product_reference_unverified");
 const bucket=await db.storage.getBucket(MODEL_MEDIA_BUCKET);
 if(bucket.error||!bucket.data||bucket.data.public!==false)throw Error("product_reference_storage_unverified");
 const stored=await db.storage.from(MODEL_MEDIA_BUCKET).download(a.object_key);
 if(stored.error||!stored.data||stored.data.size!==a.bytes||stored.data.size>PRODUCT_REFERENCE_MAX_BYTES||stored.data.type.split(";")[0].trim()!==a.mime)throw Error("product_reference_readback_unverified");
 const bytes=Buffer.from(await stored.data.arrayBuffer());
 const proof=await verifyProductReferenceBytes(bytes,{expectedSha256:ref.sha256,expectedBytes:a.bytes,mime:a.mime});
 // Recheck revocation, version and hash after reading the bytes.
 const after=await resolve();
 if(after.mediaId!==ref.mediaId||after.sha256!==ref.sha256||after.version!==ref.version)throw Error("product_reference_changed");
 return {bytes,proof,reference:ref,providerUseEnabled:false as const};
}

export async function readBusinessProductReference(owner:string,workspaceId:string,productId:string){
 return readVerifiedVisualReference(owner,()=>resolveBusinessProduct(owner,workspaceId,productId));
}
export async function resolveBusinessCharacter(owner:string,workspaceId:string,characterId:string,mediaId:string){
 const r=await supabaseAdmin().rpc("business_resolve_character_image",{p_user:owner,p_workspace:workspaceId,p_character:characterId,p_media:mediaId});
 if(r.error||!Array.isArray(r.data)||r.data.length!==1)throw Error("character_reference_unverified");
 const a=r.data[0],parsed=productReferenceIdentity.safeParse({mediaId:a.media_id,sha256:a.sha256,version:a.version});
 if(!parsed.success)throw Error("character_reference_unverified");
 return parsed.data;
}
export async function readBusinessCharacterReference(owner:string,workspaceId:string,characterId:string,mediaId:string){
 return readVerifiedVisualReference(owner,()=>resolveBusinessCharacter(owner,workspaceId,characterId,mediaId));
}
