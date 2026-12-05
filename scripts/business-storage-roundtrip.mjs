// Test-only storage round-trip; never creates a paid job or settlement.
import assert from "node:assert/strict";
import {randomUUID,createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createClient} from "@supabase/supabase-js";
import sharp from "sharp";
import ffmpeg from "ffmpeg-static";
const url=String(process.env.BUSINESS_TEST_SUPABASE_URL??"").trim().replace(/\/$/,"");
const key=process.env.BUSINESS_TEST_SUPABASE_SERVICE_ROLE_KEY?.trim();
const anon=process.env.BUSINESS_TEST_SUPABASE_ANON_KEY?.trim();
if(url!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||!key||!anon||!ffmpeg||process.env.VERCEL_ENV==="production")throw Error("Test-only credentials and FFmpeg required.");
if(!process.argv.includes("--confirm-test-roundtrip"))throw Error("Explicit fixture upload and cleanup approval required.");
const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const publicClient=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
const hash=b=>createHash("sha256").update(b).digest("hex");
const dir=mkdtempSync(join(tmpdir(),"business-storage-fixture-"));
try{
 const file=join(dir,"fixture.mp4");
 execFileSync(ffmpeg,["-hide_banner","-loglevel","error","-f","lavfi","-i","color=c=blue:s=1920x1080:r=2:d=5","-f","lavfi","-i","sine=frequency=440:sample_rate=44100:duration=5","-c:v","libx264","-threads","1","-pix_fmt","yuv420p","-preset","ultrafast","-c:a","aac","-y",file]);
 const cases=[{bucket:"business-creative-private",mime:"video/mp4",limit:50*1024*1024,ext:"mp4",bytes:readFileSync(file)},{bucket:"business-creative-images-private",mime:"image/png",limit:12*1024*1024,ext:"png",bytes:await sharp({create:{width:1024,height:1024,channels:3,background:"#124479"}}).png().toBuffer()}];
 for(const c of cases){
  const check=await db.storage.getBucket(c.bucket),b=check.data;
  assert.ok(!check.error&&b&&b.public===false&&Number(b.file_size_limit)===c.limit&&Array.isArray(b.allowed_mime_types)&&b.allowed_mime_types.length===1&&b.allowed_mime_types[0]===c.mime,"private bucket configuration required");
  const path="acceptance-fixtures/"+randomUUID()+"/"+hash(c.bytes)+"."+c.ext,store=db.storage.from(c.bucket);
  let attempted=false;
  try{
   attempted=true;const u=await store.upload(path,c.bytes,{contentType:c.mime,upsert:false,cacheControl:"0"});assert.equal(u.error,null,"fixture upload");
   const d=await store.download(path);assert.equal(d.error,null,"private readback");assert.ok(d.data);assert.equal(d.data.size,c.bytes.length);assert.equal(hash(Buffer.from(await d.data.arrayBuffer())),hash(c.bytes));
   const blocked=await publicClient.storage.from(c.bucket).download(path);assert.ok(blocked.error&&!blocked.data,"anonymous read must fail");
   const signed=await publicClient.storage.from(c.bucket).createSignedUrl(path,60);assert.ok(signed.error&&!signed.data,"anonymous signing must fail");
   console.log("PASS "+c.bucket+": byte round-trip, SHA-256 and anonymous access denied.");
  }finally{if(attempted){const removed=await store.remove([path]);if(removed.error)throw Error("Fixture cleanup not confirmed: "+c.bucket+" / "+path);}}
 }
}finally{rmSync(dir,{recursive:true,force:true});}
console.log("Storage fixture tests complete. No provider production, customer delivery, payment or entitlement was tested.");
