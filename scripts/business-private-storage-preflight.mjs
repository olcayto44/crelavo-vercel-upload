// Run only in a trusted shell with TEST project credentials already configured.
// Never put a service-role key in a command line, repository or browser.
import {createClient} from "@supabase/supabase-js";
const TEST_URL="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const buckets=[
 {id:"business-creative-private",limit:50*1024*1024,mime:"video/mp4"},
 {id:"business-creative-images-private",limit:12*1024*1024,mime:"image/png"}
];
const url=String(process.env.BUSINESS_TEST_SUPABASE_URL??"").trim().replace(/\/$/,"");
const key=String(process.env.BUSINESS_TEST_SUPABASE_SERVICE_ROLE_KEY??"").trim();
if(url!==TEST_URL||!key||process.env.VERCEL_ENV==="production")throw Error("Test-only Storage credentials required.");
const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const list=await db.storage.listBuckets();
if(list.error)throw Error("Storage access not verified.");
const create=process.argv.includes("--create-test-bucket")||process.argv.includes("--create-test-buckets");
for(const spec of buckets){
 const existing=list.data.find(b=>b.id===spec.id);
 if(!existing){
  if(!create)throw Error("Missing private test bucket "+spec.id+". Explicit creation flag required.");
  const created=await db.storage.createBucket(spec.id,{public:false,fileSizeLimit:spec.limit,allowedMimeTypes:[spec.mime]});
  if(created.error)throw Error("Private test bucket creation failed: "+spec.id);
 }
 const check=await db.storage.getBucket(spec.id),b=check.data;
 if(check.error||!b||b.public!==false||Number(b.file_size_limit)!==spec.limit||!Array.isArray(b.allowed_mime_types)||b.allowed_mime_types.length!==1||b.allowed_mime_types[0]!==spec.mime)throw Error("Bucket configuration mismatch: "+spec.id+". Existing buckets will not be modified.");
 console.log("PASS: "+spec.id+"; "+spec.limit+" bytes; "+spec.mime+" only; private.");
}
console.log("Both private bucket configurations verified. Actual object RLS, upload/readback and delivery authorization still require acceptance.");
