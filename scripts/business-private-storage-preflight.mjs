// Run manually in a trusted shell with TEST project credentials already configured.
// Never put a service-role key in a command line, repository, or browser.
import {createClient} from "@supabase/supabase-js";
const TEST_URL="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const BUCKET="business-creative-private";
const limit=50*1024*1024;
const url=String(process.env.BUSINESS_TEST_SUPABASE_URL??"").trim().replace(/\/$/,"");
const key=String(process.env.BUSINESS_TEST_SUPABASE_SERVICE_ROLE_KEY??"").trim();
if(url!==TEST_URL||!key||process.env.VERCEL_ENV==="production")throw Error("Test-only Storage credentials required.");
const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const list=await db.storage.listBuckets();
if(list.error)throw Error("Storage access not verified.");
const existing=list.data.find(b=>b.id===BUCKET);
if(!existing){
 if(!process.argv.includes("--create-test-bucket"))throw Error("Missing private test bucket. Explicit creation flag required.");
 const created=await db.storage.createBucket(BUCKET,{public:false,fileSizeLimit:limit,allowedMimeTypes:["video/mp4"]});
 if(created.error)throw Error("Private test bucket creation failed; check project Storage limits.");
}
const check=await db.storage.getBucket(BUCKET);
const b=check.data;
if(check.error||!b||b.public!==false||Number(b.file_size_limit)!==limit||!Array.isArray(b.allowed_mime_types)||b.allowed_mime_types.length!==1||b.allowed_mime_types[0]!=="video/mp4")throw Error("Bucket configuration mismatch. Existing bucket will not be modified.");
console.log("PASS: test private Business bucket exists; 50 MiB, video/mp4 only. Object RLS and actual upload/download still require separate acceptance.");
