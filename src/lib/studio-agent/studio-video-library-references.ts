import "server-only";
import {createHash} from "node:crypto";
import {z} from "zod";
import {supabaseAdmin} from "@/lib/supabase";
import {verifiedModelReferences,MODEL_MEDIA_BUCKET} from "@/lib/model-media-contract";
import {preparePoyoMagi} from "@/lib/model-poyo-task-contract";
const uuid=z.string().uuid();
const selection=z.strictObject({itemId:uuid,version:z.number().int().positive(),mediaId:uuid});
const request=z.strictObject({prompt:z.string().trim().min(1).max(1500),duration:z.number().int().min(4).max(30),aspect:z.enum(["16:9","9:16","1:1"]),selections:z.array(selection).min(1).max(20)});
export async function prepareStudioLibraryReferences(owner:string,raw:unknown){
 if(process.env.VERCEL_ENV!=="preview"||process.env.NEXT_PUBLIC_SUPABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||process.env.CRELAVO_STUDIO_VIDEO_REFERENCE_TEST_ENABLED!=="1"||process.env.CRELAVO_STUDIO_VIDEO_QUOTE_CANARY_ID!==owner)throw Error("reference_pilot_disabled");
 const p=request.parse(raw),db=supabaseAdmin(),rows=[];
 for(const s of p.selections){
  const r=await db.rpc("studio_video_resolve_reference",{p_user:owner,p_item:s.itemId,p_version:s.version,p_media:s.mediaId});
  if(r.error||!Array.isArray(r.data)||r.data.length!==1)throw Error("reference_unverified");
  rows.push(r.data[0]);
 }
 const refs=verifiedModelReferences(owner,"magi-2",rows.map(r=>({id:r.media_id,user_id:owner,model_id:"magi-2",kind:r.kind,mime:r.mime,bytes:r.bytes,object_key:r.object_key,state:"verified",sha256:r.sha256,duration_ms:r.duration_ms})),"https://crelavo.com");
 if(rows.reduce((sum,r)=>sum+r.bytes,0)>50*1024*1024)throw Error("reference_total_size_limit");
 const b=await db.storage.getBucket(MODEL_MEDIA_BUCKET);if(b.error||b.data?.public!==false)throw Error("reference_storage_unverified");
 for(let i=0;i<rows.length;i++){
  const a=rows[i],s=p.selections[i],stored=await db.storage.from(MODEL_MEDIA_BUCKET).download(a.object_key);
  if(stored.error||!stored.data||stored.data.size!==a.bytes||stored.data.type.split(";")[0].trim()!==a.mime||createHash("sha256").update(Buffer.from(await stored.data.arrayBuffer())).digest("hex")!==a.sha256)throw Error("reference_readback_unverified");
  const after=await db.rpc("studio_video_resolve_reference",{p_user:owner,p_item:s.itemId,p_version:s.version,p_media:s.mediaId});
  if(after.error||JSON.stringify(after.data)!==JSON.stringify([a]))throw Error("reference_changed");
 }
 // URL placeholders validate the provider schema only. No capability grants or private URL exposure.
 preparePoyoMagi({mode:"reference",prompt:p.prompt,duration:p.duration,ratio:p.aspect,audio:true,assets:refs},"https://crelavo.com");
 const references=rows.map(r=>({itemId:r.item_id,version:r.version,role:r.role,mediaId:r.media_id,sha256:r.sha256,kind:r.kind}));
 return {referencePlanHash:createHash("sha256").update(JSON.stringify({version:"studio-video-library-v1",owner,prompt:p.prompt,duration:p.duration,aspect:p.aspect,references})).digest("hex"),references,dispatchEnabled:false as const,providerTransferReady:false as const};
}
