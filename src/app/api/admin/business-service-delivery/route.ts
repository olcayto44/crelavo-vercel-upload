import {flushManagedNotice} from "@/lib/business-managed-notices";
import {z} from "zod";
import {randomUUID} from "node:crypto";
import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
import {manualServiceEnabled} from "@/lib/business-manual-service";
export const dynamic="force-dynamic";
const bucket="business-managed-deliveries-private",maxBytes=52428800;
const base={id:z.string().uuid(),revision:z.number().int().positive(),bytes:z.number().int().min(1).max(maxBytes)};
const schema=z.discriminatedUnion("action",[z.strictObject({action:z.literal("setup")}),z.strictObject({action:z.literal("prepare"),...base}),z.strictObject({action:z.literal("finalize"),...base,path:z.string().max(100),note:z.string().trim().max(2000),reviewed:z.literal(true)})]);
export async function POST(request:Request){const a=await requireAdminPermission(request,"owner");if(!a.ok)return a.response;if(!manualServiceEnabled())return noStoreJson({error:"Delivery pilot disabled."},{status:403});const rate=rateLimit({key:"manual-business-delivery:"+a.context.email,limit:20,windowMs:60000});if(!rate.allowed)return rateLimitResponse(rate.resetAt);try{const raw=await request.text();if(raw.length>6000)return noStoreJson({error:"Request too large."},{status:413});const p=schema.safeParse(JSON.parse(raw));if(!p.success)return noStoreJson({error:"Invalid delivery request."},{status:400});const v=p.data,db=supabaseAdmin();let b=await db.storage.getBucket(bucket);
 if(v.action==="setup"){if(b.error){const r=await db.storage.createBucket(bucket,{public:false,fileSizeLimit:maxBytes,allowedMimeTypes:["application/zip"]});if(r.error)return noStoreJson({error:"Private bucket could not be created."},{status:409});b=await db.storage.getBucket(bucket);}}
 if(b.error||!b.data||b.data.public||b.data.file_size_limit!==maxBytes||b.data.allowed_mime_types?.length!==1||b.data.allowed_mime_types[0]!=="application/zip")return noStoreJson({error:"Private ZIP bucket missing or misconfigured. Existing buckets are not modified."},{status:409});
 if(v.action==="setup")return noStoreJson({status:"ready"});
 if(v.action==="prepare"){const o=await db.from("business_service_orders").select("id,state,revision").eq("id",v.id).maybeSingle();if(o.error||!o.data||o.data.state!=="quality_review"||o.data.revision!==v.revision)return noStoreJson({error:"Order must be in quality review."},{status:409});const path=v.id+"/"+randomUUID()+".zip";const token=await db.storage.from(bucket).createSignedUploadUrl(path,{upsert:false});if(token.error||!token.data)return noStoreJson({error:"Upload authorization unavailable."},{status:409});return noStoreJson({bucket,path,token:token.data.token});}
 const r=await db.rpc("business_finalize_service_delivery",{p_id:v.id,p_revision:v.revision,p_path:v.path,p_bytes:v.bytes,p_note:v.note});if(r.error)return noStoreJson({error:/^service_[a-z_]{1,70}$/.test(r.error.message)?r.error.message:"Delivery not confirmed."},{status:409});await flushManagedNotice("order:"+v.id+":"+(v.revision+1));return noStoreJson({state:r.data});
 }catch{return noStoreJson({error:"Delivery unavailable."},{status:503})}}
