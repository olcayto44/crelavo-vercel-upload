import "server-only";
import {supabaseAdmin} from "@/lib/supabase";
export const referenceBucket="business-managed-references-private";
export const referenceMimes=["image/jpeg","image/png","image/webp","application/pdf"] as const;
export const referenceMaxBytes=10485760;
export async function verifyReferenceBucket(setup=false){const db=supabaseAdmin();let b=await db.storage.getBucket(referenceBucket);if(b.error&&setup){const r=await db.storage.createBucket(referenceBucket,{public:false,fileSizeLimit:referenceMaxBytes,allowedMimeTypes:[...referenceMimes]});if(r.error)throw Error("Reference bucket setup failed.");b=await db.storage.getBucket(referenceBucket);}if(b.error||!b.data||b.data.public||b.data.file_size_limit!==referenceMaxBytes||b.data.allowed_mime_types?.length!==referenceMimes.length||referenceMimes.some(m=>!b.data.allowed_mime_types?.includes(m)))throw Error("Private reference bucket is not configured.");}
