"use client";
import {supabaseBrowser} from "@/lib/supabase";
import type {SupabaseClient} from "@supabase/supabase-js";
import {decodeImageProject} from "./studio-local-image-project";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",bucket="studio-private";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const imageProjectCategories=["image","brand_kit","visual_clone","virtual_model_studio"] as const;
export type ImageProjectCategory=typeof imageProjectCategories[number];
export type CloudImageSnapshot={id:string;project_id:string;revision:number;title:string;created_at:string;byte_size:number;sha256:string;object_path:string};
const checkCategory=(category:string):ImageProjectCategory=>{if(!imageProjectCategories.some(c=>c===category))throw Error("Invalid image category.");return category as ImageProjectCategory;};
async function requireOwner(owner?:string){
 if(process.env.NEXT_PUBLIC_SUPABASE_URL!==origin)throw Error("Cloud image test is unavailable.");
 const db=supabaseBrowser() as SupabaseClient<any>,auth=await db.auth.getUser();
 if(auth.error||!auth.data.user?.id||!(auth.data.user.email_confirmed_at||auth.data.user.confirmed_at)||owner&&auth.data.user.id!==owner)throw Error("Sign in to the verified test account.");
 return {db,owner:auth.data.user.id};
}
async function digest(blob:Blob){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer())),v=>v.toString(16).padStart(2,"0")).join("");}
export async function listCloudImageProjects(category:string,owner:string):Promise<CloudImageSnapshot[]>{
 const c=checkCategory(category),{db}=await requireOwner(owner);
 const q=await db.from("studio_image_project_snapshots").select("id,project_id,revision,title,created_at,byte_size,sha256,object_path").eq("user_id",owner).eq("category",c).order("created_at",{ascending:false}).limit(30);
 if(q.error)throw Error("Cloud projects unavailable.");
 await requireOwner(owner);return q.data||[];
}
export async function saveCloudImageProject(category:string,owner:string,title:string,blob:Blob,existingProjectId?:string){
 const c=checkCategory(category),{db}=await requireOwner(owner);
 if(blob.size>75000000)throw Error("Project exceeds 75 MB.");
 await decodeImageProject(blob);const sha=await digest(blob);await requireOwner(owner);
 const records=await db.from("studio_image_project_snapshots").select("project_id,byte_size").eq("user_id",owner).limit(31);
 if(records.error)throw Error("Project quota check unavailable.");
 const rows=records.data||[];
 if(rows.length>=30||rows.reduce((n,row)=>n+Number(row.byte_size),0)+blob.size>300000000)throw Error("Cloud snapshot limit reached. Save a local copy instead.");
 const projectId=existingProjectId||crypto.randomUUID(),id=crypto.randomUUID(),path=owner+"/"+projectId+"/"+id+".crelavoimg",name=title.trim().slice(0,120)||"Image project";
 if(existingProjectId){
  if(!uuid.test(existingProjectId)||rows.filter(row=>row.project_id===projectId).length>=20)throw Error("Project revision limit reached.");
  const existing=await db.from("studio_projects").select("id").eq("id",projectId).eq("user_id",owner).eq("category",c).maybeSingle();
  if(existing.error||existing.data?.id!==projectId)throw Error("Project scope changed.");
 }else{
  const p=await db.from("studio_projects").insert({id:projectId,user_id:owner,category:c,title:name}).select("id").single();
  if(p.error||p.data?.id!==projectId)throw Error("Cloud project creation unavailable.");
 }
 await requireOwner(owner);
 const upload=await db.storage.from(bucket).upload(path,blob,{contentType:"application/octet-stream",upsert:false,cacheControl:"0"});
 if(upload.error)throw Error("Cloud upload requires review. Keep the local project file.");
 await requireOwner(owner);
 const readback=await db.storage.from(bucket).download(path);
 if(readback.error||!readback.data||readback.data.size!==blob.size||await digest(readback.data)!==sha)throw Error("Cloud upload verification failed. Keep the local file.");
 await requireOwner(owner);
 const record={id,project_id:projectId,user_id:owner,category:c,title:name,object_path:path,byte_size:blob.size,sha256:sha};
 const saved=await db.from("studio_image_project_snapshots").insert(record).select("id,revision").single();
 if(saved.error||saved.data?.id!==id){
  // Read back the exact ID first; never delete an object referenced by a committed snapshot.
  await requireOwner(owner);
  const existing=await db.from("studio_image_project_snapshots").select("id,revision,sha256,object_path").eq("id",id).eq("user_id",owner).eq("project_id",projectId).maybeSingle();
  if(!existing.error&&existing.data?.id===id&&existing.data.sha256===sha&&existing.data.object_path===path)return {id,projectId,revision:Number(existing.data.revision)};
  if(!existing.error&&!existing.data&&saved.error?.code==="23514"){await db.storage.from(bucket).remove([path]);throw Error("Cloud snapshot quota reached. Keep the local copy.");}
  throw Error("Cloud save confirmation unavailable. Refresh saved projects before retrying.");
 }
 await requireOwner(owner);return {id,projectId,revision:Number(saved.data.revision)};
}
export async function openCloudImageProject(category:string,owner:string,id:string){
 const c=checkCategory(category),{db}=await requireOwner(owner);
 if(!uuid.test(id))throw Error("Invalid snapshot.");
 const q=await db.from("studio_image_project_snapshots").select("id,project_id,revision,title,byte_size,sha256,object_path").eq("id",id).eq("user_id",owner).eq("category",c).single();
 const row=q.data;
 if(q.error||!row||!uuid.test(row.project_id)||row.object_path!==owner+"/"+row.project_id+"/"+id+".crelavoimg"||!Number.isSafeInteger(row.byte_size)||row.byte_size<13||row.byte_size>75000000||!/^[a-f0-9]{64}$/.test(row.sha256))throw Error("Invalid cloud project record.");
 await requireOwner(owner);
 const result=await db.storage.from(bucket).download(row.object_path);
 if(result.error||!result.data||result.data.size!==row.byte_size||await digest(result.data)!==row.sha256)throw Error("Cloud project integrity check failed.");
 await decodeImageProject(result.data);await requireOwner(owner);
 return {file:new File([result.data],String(row.title||"image").slice(0,120)+".crelavoimg",{type:"application/octet-stream"}),projectId:String(row.project_id),revision:Number(row.revision)};
}
