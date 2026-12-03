// Explicit isolated synthetic test. No AI provider, wallet or production DB calls.
import assert from "node:assert/strict";
import {createClient} from "@supabase/supabase-js";
import {randomUUID,createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
const e=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
assert(e.VERCEL_ENV!=="production"&&e.MODEL_MEDIA_TEST_DATABASE_URL===origin&&e.MODEL_MEDIA_TEST_DATABASE_ORIGIN===origin&&e.STUDIO_REUSE_REHEARSAL_IMAGE_FIXTURE==="1");
const owner=e.MODEL_MEDIA_PILOT_USER_ID||"",revision=e.RAILWAY_GIT_COMMIT_SHA||"";
assert(/^[0-9a-f-]{36}$/i.test(owner)&&/^[a-f0-9]{40}$/.test(revision)&&e.MODEL_MEDIA_TEST_SERVICE_KEY);
const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
function ok(r,label){if(r.error)throw Error(label);return r.data;}
const hash=b=>createHash("sha256").update(b).digest("hex");
const item=randomUUID(),media=randomUUID(),id=randomUUID(),bucket="studio-image-reference-prepared",originalBucket="model-original-quarantine";
const original=owner+"/"+media+"/original",sourcePath=owner+"/"+id+"/source.png",maskPath=owner+"/"+id+"/mask.png",outputPath=owner+"/"+id+"/fixture-result.png";
const source=execFileSync("ffmpeg",["-v","error","-f","lavfi","-i","color=c=blue:s=1200x800,drawbox=x=300:y=200:w=600:h=400:color=red:t=fill","-frames:v","1","-threads","1","-c:v","png","-f","image2pipe","pipe:1"],{timeout:30000,maxBuffer:12000000});
const mask=execFileSync("ffmpeg",["-v","error","-f","lavfi","-i","color=c=black:s=1200x800,drawbox=x=300:y=200:w=600:h=400:color=white:t=fill","-frames:v","1","-threads","1","-pix_fmt","gray","-c:v","png","-f","image2pipe","pipe:1"],{timeout:30000,maxBuffer:12000000});
const output=execFileSync("ffmpeg",["-v","error","-f","lavfi","-i","color=c=blue:s=1200x800","-frames:v","1","-threads","1","-c:v","png","-f","image2pipe","pipe:1"],{timeout:30000,maxBuffer:12000000});
const raw=execFileSync("ffmpeg",["-v","error","-f","image2pipe","-i","pipe:0","-frames:v","1","-pix_fmt","gray","-f","rawvideo","pipe:1"],{input:mask,timeout:30000,maxBuffer:2000000});
assert.equal(raw.length,960000);let selected=0;for(const v of raw){assert(v===0||v===255);if(v===255)selected++;}assert.equal(selected,240000);
const files=[];
async function put(b,p,bytes){files.push([b,p]);ok(await db.storage.from(b).upload(p,bytes,{contentType:"image/png",upsert:false}),"FIXTURE_UPLOAD");const read=ok(await db.storage.from(b).download(p),"FIXTURE_DOWNLOAD");assert.equal(read.size,bytes.length);assert.equal(hash(Buffer.from(await read.arrayBuffer())),hash(bytes));}
async function del(table,query){ok(await query(db.from(table).delete()),"FIXTURE_DELETE_"+table);}
let completed=false;
try{
 assert.equal(ok(await db.from("profiles").select("id").eq("id",owner).single(),"FIXTURE_PROFILE").id,owner);
 for(const b of [bucket,originalBucket])assert.equal(ok(await db.storage.getBucket(b),"FIXTURE_BUCKET").public,false);
 ok(await db.from("studio_library_items").insert({id:item,user_id:owner,kind:"object",name:"Synthetic image storage fixture"}),"FIXTURE_ITEM");
 ok(await db.from("studio_library_versions").insert({item_id:item,user_id:owner,version:1,snapshot:{}}),"FIXTURE_VERSION");
 await put(originalBucket,original,source);
 ok(await db.from("model_media_assets").insert({id:media,user_id:owner,model_id:"magi-2",kind:"image",mime:"image/png",bytes:source.length,object_key:original,state:"verified",sha256:hash(source)}),"FIXTURE_ASSET");
 ok(await db.from("studio_library_media_links").insert({item_id:item,user_id:owner,version:1,media_id:media,ordinal:0}),"FIXTURE_LINK");
 ok(await db.from("studio_library_permissions").insert({media_id:media,user_id:owner,identity_kind:"original_or_licensed",status:"verified",face_allowed:false,reviewed_at:new Date().toISOString(),reviewer:"synthetic-fixture",review_note:"Generated geometric test fixture only"}),"FIXTURE_PERMISSION");
 ok(await db.from("studio_image_reference_preparations").insert({id,user_id:owner,item_id:item,reference_version:1,media_id:media,source_sha256:hash(source),prepared_sha256:hash(source),mask_sha256:hash(mask),width:1200,height:800,has_alpha:false,selected_pixels:selected,source_bytes:source.length,mask_bytes:mask.length}),"FIXTURE_RESERVE");
 const finish=()=>db.rpc("studio_image_reference_preparation_finish",{p_user:owner,p_id:id,p_source_hash:hash(source),p_mask_hash:hash(mask)});
 assert.equal(ok(await finish(),"FIXTURE_MISSING"),false);
 await put(bucket,sourcePath,source);await put(bucket,maskPath,mask);
 assert.equal(ok(await finish(),"FIXTURE_FINISH"),true);
 assert.equal(ok(await db.from("studio_image_reference_preparations").select("state").eq("id",id).eq("user_id",owner).single(),"FIXTURE_STATE").state,"prepared");
 await put(bucket,outputPath,output);
 const signed=ok(await db.storage.from(bucket).createSignedUrl(outputPath,60),"FIXTURE_SIGN"),url=new URL(signed.signedUrl);assert.equal(url.origin,origin);
 const res=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(30000)});assert(res.ok);assert.equal(hash(Buffer.from(await res.arrayBuffer())),hash(output));
 ok(await db.from("studio_library_permissions").update({status:"revoked"}).eq("media_id",media).eq("user_id",owner),"FIXTURE_REVOKE");
 assert.equal(ok(await db.rpc("studio_image_reference_preparation_current",{p_user:owner,p_item:item,p_version:1,p_media:media,p_sha:hash(source)}),"FIXTURE_RECHECK"),false);
 completed=true;
}finally{
 for(const [b,p] of files)ok(await db.storage.from(b).remove([p]),"FIXTURE_OBJECT_CLEANUP");
 await del("studio_image_reference_preparations",q=>q.eq("id",id).eq("user_id",owner));
 await del("studio_library_permissions",q=>q.eq("media_id",media).eq("user_id",owner));
 await del("studio_library_media_links",q=>q.eq("item_id",item).eq("media_id",media).eq("user_id",owner));
 await del("model_media_assets",q=>q.eq("id",media).eq("user_id",owner));
 await del("studio_library_versions",q=>q.eq("item_id",item).eq("user_id",owner));
 await del("studio_library_items",q=>q.eq("id",item).eq("user_id",owner));
 for(const [b,p] of files){const prefix=p.slice(0,p.lastIndexOf("/")),name=p.slice(p.lastIndexOf("/")+1);const list=ok(await db.storage.from(b).list(prefix,{limit:100,search:name}),"FIXTURE_CLEANUP_LIST");assert(!list.some(x=>x.name===name));}
}
assert(completed);
ok(await db.from("studio_image_storage_fixture_receipts").insert({id:randomUUID(),revision,source_bytes:source.length,mask_bytes:mask.length,output_bytes:output.length,width:1200,height:800,private_roundtrip:true,signed_delivery:true,permission_recheck:true,cleanup_passed:true}),"FIXTURE_RECEIPT");
console.log("PASS isolated synthetic image source/mask/result storage, signed read, revoked permission and exact cleanup. No AI or credit operation.");
