// Use the supported Storage API, never mutate storage metadata through SQL.
import {createClient} from "@supabase/supabase-js";
const origin="https://yahegfagwxvixjnybkaw.supabase.co",names=["studio-video-edit-transfer","studio-video-edit-results"];
export async function ensureUpscaleBuckets(storage,apply=false){
 const rows=await storage.listBuckets();
 if(rows.error||!Array.isArray(rows.data))throw Error("BUCKET_LIST_REQUIRED");
 const report=[];
 for(const name of names){
  let b=rows.data.find(x=>x.id===name);
  if(!b&&apply){
   const c=await storage.createBucket(name,{public:false,fileSizeLimit:50000000,allowedMimeTypes:["video/mp4"]});
   if(c.error)throw Error("BUCKET_CREATION_REVIEW");
   const r=await storage.getBucket(name);
   if(r.error||!r.data)throw Error("BUCKET_READBACK_REQUIRED");
   b=r.data;
  }
  if(!b){report.push({name,state:"missing"});continue;}
  if(b.public!==false||Number(b.file_size_limit)!==50000000||!Array.isArray(b.allowed_mime_types)||b.allowed_mime_types.length!==1||b.allowed_mime_types[0]!=="video/mp4")throw Error("BUCKET_CONFIGURATION_REVIEW");
  report.push({name,state:"private_verified"});
 }
 return report;
}
if(process.argv.includes("--check")||process.argv.includes("--apply")){
 const e=process.env,apply=process.argv.includes("--apply");
 if(e.SUPABASE_URL!==origin||!e.SUPABASE_SERVICE_ROLE_KEY||e.CRELAVO_UPSCALE_STORAGE_PROVISION!=="1"||e.CRELAVO_UPSCALE_WORKER_RELEASE==="1")throw Error("CLOSED_PRODUCTION_SCOPE_REQUIRED");
 const db=createClient(origin,e.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 console.log(JSON.stringify(await ensureUpscaleBuckets(db.storage,apply)));
}
