"use strict";
// Real isolated auth/storage acceptance, disposable accounts only. No wallet, payment or AI API.
const assert=require("node:assert/strict"),{createClient}=require("@supabase/supabase-js"),{randomUUID,randomBytes}=require("node:crypto"),sharp=require("sharp"),{load}=require("./studio-agent-test-loader.cjs");
const e=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",suite="cloud-image-auth-20261204-v1",table="studio_cloud_image_auth_acceptance";
const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
function ok(r,code){if(r.error)throw Error(code);return r.data;}
async function run(){
 if(e.VERCEL_ENV!=="preview"||e.VERCEL_GIT_COMMIT_REF!=="feat/studio-live-video-settings-20261129"||e.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"||e.STUDIO_AGENT_TEST_DATABASE_URL!==origin||e.STUDIO_CLOUD_IMAGE_AUTH_ONCE!==suite)return "disabled";
 const key=e.STUDIO_AGENT_TEST_SERVICE_KEY,anon=e.STUDIO_CLOUD_IMAGE_TEST_PUBLIC_KEY;
 if(!key||!anon?.startsWith("sb_publishable_")||key===anon)return "isolated_public_config_missing";
 // Only this standalone child process uses the isolated browser-origin configuration.
 // Normal Next.js preview/production settings are never modified.
 e.NEXT_PUBLIC_SUPABASE_URL=origin;
 const admin=createClient(origin,key,opts),bucket="studio-private";
 if(ok(await admin.storage.getBucket(bucket),"bucket").public!==false)return "bucket_unverified";
 const claim=await admin.from(table).insert({suite}).select("suite").single();if(claim.error||claim.data?.suite!==suite)return "claim_denied";
 const users=[],projects=[],objects=[];let active,code="not_completed",success=false,clean=true;
 const lib=load("src/lib/studio-cloud-image-project.ts",{"@/lib/supabase":{supabaseBrowser:()=>active}});
 const {encodeImageProject}=load("src/lib/studio-local-image-project.ts");
 const checked=async(label,fn)=>{try{return await fn()}catch{throw Error(label)}};
 async function createFixture(){
  const email="crelavo-cloud-fixture-"+randomUUID()+"@example.test",password=randomBytes(32).toString("base64url")+"Aa1!";
  const user=ok(await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{crelavo_cloud_fixture:suite}}),"create_fixture").user;
  if(!user?.id)throw Error("fixture_id");users.push(user.id);
  ok(await admin.from("profiles").upsert({id:user.id,email,role:"user"},{onConflict:"id"}),"fixture_profile");
  const client=createClient(origin,anon,opts);
  const auth=ok(await client.auth.signInWithPassword({email,password}),"real_signin");
  assert.equal(auth.user.id,user.id);assert.equal(ok(await client.auth.getUser(),"get_user").user.id,user.id);
  return {id:user.id,client};
 }
 try{
  const owner=await createFixture(),other=await createFixture();active=owner.client;
  const bytes=await sharp({create:{width:128,height:96,channels:3,background:"#2678ac"}}).png().toBuffer(),file=new Blob([bytes],{type:"image/png"});
  const blob=encodeImageProject({version:1,source:{name:"fixture.png",mime:"image/png",bytes:file.size},settings:{rotation:0,flipped:false,brightness:100,contrast:100,saturation:100,ratio:"original",format:"png",resolution:1024,overlay:"",overlayColor:"#ffffff",overlaySize:5,background:"transparent"},layers:[]},file,[]);
  const saved=await checked("save_project",()=>lib.saveCloudImageProject("image",owner.id,"Cloud auth synthetic",blob));projects.push({id:saved.projectId,owner:owner.id});objects.push(owner.id+"/"+saved.projectId+"/"+saved.id+".crelavoimg");
  assert.equal(saved.revision,1);
  const reopened=await checked("open_project",()=>lib.openCloudImageProject("image",owner.id,saved.id));assert.equal(reopened.file.size,blob.size);assert.equal(reopened.projectId,saved.projectId);
  const next=await checked("save_revision",()=>lib.saveCloudImageProject("image",owner.id,"Cloud auth revision",blob,saved.projectId));objects.push(owner.id+"/"+next.projectId+"/"+next.id+".crelavoimg");assert.equal(next.revision,2);
  assert.equal((await lib.listCloudImageProjects("image",owner.id)).length,2);
  assert.equal((await lib.listCloudImageProjects("brand_kit",owner.id)).length,0);
  active=other.client;
  await assert.rejects(()=>lib.openCloudImageProject("image",owner.id,saved.id));
  await assert.rejects(()=>lib.openCloudImageProject("image",other.id,saved.id));
  assert.equal((await lib.listCloudImageProjects("image",other.id)).length,0);
  const foreign=await active.from("studio_image_project_snapshots").select("id").eq("id",saved.id);assert(!foreign.error&&foreign.data.length===0);
  assert((await active.storage.from(bucket).download(objects[0])).error);
  await active.auth.signOut();await assert.rejects(()=>lib.listCloudImageProjects("image",other.id));
  success=true;code="verified";
 }catch(err){code=/^[a-z_]{1,80}$/.test(err?.message??"")?err.message:"acceptance_unconfirmed";}
 finally{
  // Resolve any partially created objects by exact newly-created owner prefixes only.
  for(const id of users){
   try{
    const rows=ok(await admin.from("studio_projects").select("id").eq("user_id",id),"cleanup_projects");
    for(const row of rows){const prefix=id+"/"+row.id;const listed=ok(await admin.storage.from(bucket).list(prefix,{limit:100}),"cleanup_list");const paths=listed.filter(x=>/^[0-9a-f-]{36}\.crelavoimg$/.test(x.name)).map(x=>prefix+"/"+x.name);if(paths.length)ok(await admin.storage.from(bucket).remove(paths),"cleanup_objects");const remaining=ok(await admin.storage.from(bucket).list(prefix,{limit:100}),"cleanup_verify");assert.equal(remaining.length,0);}
    ok(await admin.from("studio_projects").delete().eq("user_id",id),"cleanup_rows");
    ok(await admin.from("profiles").delete().eq("id",id),"cleanup_profile");
    ok(await admin.auth.admin.deleteUser(id),"cleanup_user");
   }catch{clean=false;}
  }
 }
 const state=success&&clean?"verified":"review_required";
 const result=await admin.from(table).update({state,code,cleanup_passed:clean,completed_at:new Date().toISOString()}).eq("suite",suite).eq("state","claimed").select("suite").single();
 if(result.error||result.data?.suite!==suite)return "receipt_unconfirmed";
 return state+"_"+code+(clean?"_clean":"_cleanup_review");
}
run().then(x=>console.log("CLOUD_IMAGE_AUTH_RESULT "+x)).catch(()=>console.log("CLOUD_IMAGE_AUTH_RESULT unconfirmed"));
