// One-time, operator-approved, exact-scope storage provisioning. Called only after the
// production central-recovery route verifies its bearer token. Never submits provider jobs.
import type {supabaseAdmin} from "../supabase";
const key="studio_upscale_storage_setup_v1";
const names=["studio-video-edit-transfer","studio-video-edit-results"] as const;
const origin="https://yahegfagwxvixjnybkaw.supabase.co";
export function approvedUpscaleStorageSetup(raw:unknown,now=Date.now()){
 if(!raw||typeof raw!=="object")return null;
 const r=raw as Record<string,unknown>;
 if(r.state!=="approved"||r.scope!=="upscale-private-buckets-v1"||typeof r.requestId!=="string"||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(r.requestId)||typeof r.expiresAt!=="string")return null;
 const expires=Date.parse(r.expiresAt);if(!Number.isFinite(expires)||expires<=now||expires>now+86400000)return null;
 return {requestId:r.requestId,expiresAt:r.expiresAt};
}
export function privateUpscaleBucketProof(raw:unknown,name:string){
 if(!raw||typeof raw!=="object"||!names.includes(name as typeof names[number]))return false;
 const b=raw as Record<string,unknown>;
 return b.id===name&&b.public===false&&Number(b.file_size_limit)===50000000&&Array.isArray(b.allowed_mime_types)&&b.allowed_mime_types.length===1&&b.allowed_mime_types[0]==="video/mp4";
}
export async function runApprovedUpscaleStorageSetup(db:ReturnType<typeof supabaseAdmin>){
 if(process.env.VERCEL_ENV!=="production"||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!==origin)return;
 const r=await db.from("platform_configs").select("value").eq("key",key).maybeSingle();if(r.error)throw Error("setup_config_read");
 const p=approvedUpscaleStorageSetup(r.data?.value);if(!p)return;
 // Use a durable compare-and-set; interrupted setup requires an operator review, not retries.
 const claim=await db.from("platform_configs").update({value:{...p,scope:"upscale-private-buckets-v1",state:"claimed"},updated_at:new Date().toISOString()}).eq("key",key).eq("value->>state","approved").eq("value->>requestId",p.requestId).select("key").maybeSingle();
 if(claim.error)throw Error("setup_claim");if(!claim.data)return;
 let state="review_required";
 try{
  const tariffs=await db.from("studio_video_edit_tariffs").select("id").eq("enabled",true).limit(1);if(tariffs.error||tariffs.data?.length)throw Error("tariffs_must_be_closed");
  const listed=await db.storage.listBuckets();if(listed.error||!listed.data)throw Error("bucket_list");
  for(const name of names){
   const existing=listed.data.find(b=>b.id===name);
   if(!existing){
    const created=await db.storage.createBucket(name,{public:false,fileSizeLimit:50000000,allowedMimeTypes:["video/mp4"]});
    if(created.error)throw Error("bucket_create");
   }
   const b=await db.storage.getBucket(name);if(b.error||!privateUpscaleBucketProof(b.data,name))throw Error("bucket_proof");
  }
  state="verified";
 }finally{
  const done=await db.from("platform_configs").update({value:{...p,scope:"upscale-private-buckets-v1",state,checkedAt:new Date().toISOString()},updated_at:new Date().toISOString()}).eq("key",key).eq("value->>state","claimed").eq("value->>requestId",p.requestId).select("key").maybeSingle();
  if(done.error||!done.data)throw Error("setup_receipt");
 }
}
