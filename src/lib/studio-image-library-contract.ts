import {z} from "zod";
import {modelAssetKey} from "./model-media-contract";
const id=z.string().uuid();
const itemSchema=z.object({id,user_id:id,kind:z.enum(["character","environment","object","style"]),name:z.string().trim().min(1).max(120),latest_version:z.number().int().positive(),archived_at:z.null()});
const linkSchema=z.object({item_id:id,user_id:id,version:z.number().int().positive(),media_id:id});
const assetSchema=z.object({id,user_id:id,kind:z.literal("image"),mime:z.enum(["image/png","image/jpeg","image/webp"]),bytes:z.number().int().min(1).max(25000000),object_key:z.string(),state:z.literal("verified"),sha256:z.string().regex(/^[a-f0-9]{64}$/),duration_ms:z.null()});
const permissionSchema=z.object({media_id:id,user_id:id,status:z.literal("verified"),identity_kind:z.enum(["self","authorized_person","original_or_licensed"]),face_allowed:z.boolean(),reviewed_at:z.string().min(1),reviewer:z.string().trim().min(1).max(200),review_note:z.string().trim().min(10)});
export function verifiedEditorLibraryImage(owner:string,itemRaw:unknown,linkRaw:unknown,assetRaw:unknown,permissionRaw:unknown){
 id.parse(owner);
 const i=itemSchema.parse(itemRaw),l=linkSchema.parse(linkRaw),a=assetSchema.parse(assetRaw),p=permissionSchema.parse(permissionRaw);
 if([i.user_id,l.user_id,a.user_id,p.user_id].some(v=>v!==owner)||i.id!==l.item_id||i.latest_version!==l.version||l.media_id!==a.id||p.media_id!==a.id||a.object_key!==modelAssetKey(owner,a.id))throw Error("library_scope_mismatch");
 if((i.kind==="character"||p.identity_kind!=="original_or_licensed")&&!p.face_allowed)throw Error("face_permission_required");
 return {itemId:i.id,version:l.version,mediaId:a.id,name:i.name,kind:i.kind,mime:a.mime,bytes:a.bytes,sha256:a.sha256,objectKey:a.object_key};
}
