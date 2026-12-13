import "server-only";
import {z} from "zod";
import {supabaseAdmin} from "@/lib/supabase";
import {bundleBrief,bundleCredits,bundleHash,buildBrandFiles,buildCampaignFiles,buildBundleZip,digest,type AssetProof,type BundleBrief,type BundleKind} from "./bundle-files";
const origin="https://yahegfagwxvixjnybkaw.supabase.co",bucket="studio-final-private",table="studio_bundle_customer_jobs";
const uid=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/);
type DB=ReturnType<typeof supabaseAdmin>;
const lanes={flux:{table:"studio_flux_customer_jobs",bucket,ext:"png",mime:"image/png",cap:10000,credits:100,max:12582912},wan:{table:"studio_wan_customer_jobs",bucket:"studio-video-live-private",ext:"mp4",mime:"video/mp4",cap:100000,credits:200,max:25000000},runway:{table:"studio_runway_customer_jobs",bucket:"studio-video-live-private",ext:"mp4",mime:"video/mp4",cap:600000,credits:1200,max:25000000},avatar:{table:"studio_avatar_customer_jobs",bucket,ext:"mp4",mime:"video/mp4",cap:500000,credits:650,max:25000000}} as const;
type Lane=keyof typeof lanes;
export const bundleScope=(env=process.env)=>env.VERCEL_ENV==="production"&&env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")===origin&&env.STUDIO_AGENT_ISOLATED_PREVIEW!=="true";
export async function bundlePolicy(db:DB,kind:BundleKind){if(!bundleScope()||process.env.CRELAVO_STUDIO_BUNDLE_CUSTOMER_ENABLED!=="1")return false;const r=await db.from("studio_bundle_customer_policy").select("enabled,credits").eq("kind",kind).maybeSingle();return !r.error&&r.data?.enabled===true&&r.data.credits===bundleCredits[kind]}
async function loadProof(db:DB,owner:string,lane:Lane,id:string){
 uid.parse(owner);uid.parse(id);const c=lanes[lane],r=await db.from(c.table).select("id,state,credits,cap_micro_usd,actual_micro_usd,receipt_hash,artifact_sha,artifact_bytes,artifact_path,request_id").eq("id",id).eq("user_id",owner).eq("state","settled").maybeSingle(),j=r.data;
 if(r.error||!j||j.credits!==c.credits||j.cap_micro_usd!==c.cap||!Number.isSafeInteger(j.actual_micro_usd)||j.actual_micro_usd<1||j.actual_micro_usd>c.cap||!uid.safeParse(j.request_id).success||!sha.safeParse(j.receipt_hash).success||!sha.safeParse(j.artifact_sha).success||!Number.isSafeInteger(j.artifact_bytes)||j.artifact_bytes<16||j.artifact_bytes>c.max)throw Error("bundle_source_unverified");
 const path=(lane==="flux"||lane==="avatar"?lane+"/":"")+owner+"/"+id+"/"+j.artifact_sha+"."+c.ext;
 if(j.artifact_path!==path)throw Error("bundle_source_scope");
 const b=await db.storage.getBucket(c.bucket);if(b.error||b.data?.public!==false)throw Error("bundle_source_bucket");
 return {proof:{lane,id,sha:j.artifact_sha,bytes:j.artifact_bytes} as AssetProof,path,config:c};
}
export async function bundleProof(db:DB,owner:string,brief:BundleBrief){if(brief.kind==="brand_kit")return [];const a=await Promise.all([loadProof(db,owner,"flux",brief.imageId),loadProof(db,owner,brief.videoLane,brief.videoId)]);return a.map(x=>x.proof)}
async function sourceBytes(db:DB,owner:string,p:AssetProof){const r=await loadProof(db,owner,p.lane,p.id);if(JSON.stringify(r.proof)!==JSON.stringify(p))throw Error("bundle_source_changed");const o=await db.storage.from(r.config.bucket).download(r.path);if(o.error||!o.data||o.data.size!==p.bytes||o.data.type.split(";")[0]!==r.config.mime)throw Error("bundle_source_readback");const b=Buffer.from(await o.data.arrayBuffer());if(digest(b)!==p.sha)throw Error("bundle_source_digest");return b}
export async function bundleAssets(db:DB,owner:string){const entries=[];for(const lane of Object.keys(lanes) as Lane[]){const c=lanes[lane],r=await db.from(c.table).select("id,artifact_bytes,created_at").eq("user_id",owner).eq("state","settled").lte("artifact_bytes",c.max).order("created_at",{ascending:false}).limit(20);if(r.error)throw Error("bundle_assets_unavailable");for(const j of r.data??[])entries.push({lane,id:j.id,bytes:j.artifact_bytes,date:j.created_at})}return entries}
export async function transitionBundle(db:DB,owner:string,id:string,kind:BundleKind,plan:string,action:string,extra:Record<string,unknown>={}){const r=await db.rpc("studio_bundle_customer_transition",{p_user:owner,p_id:id,p_kind:kind,p_action:action,p_hash:plan,...extra});if(r.error)throw Error(r.error.message);return r.data}
async function store(db:DB){const b=await db.storage.getBucket(bucket);if(b.error||b.data?.public!==false||(b.data.allowed_mime_types!=null&&!b.data.allowed_mime_types.includes("application/zip")))throw Error("bundle_private_storage");return db.storage.from(bucket)}
async function checkReadback(db:DB,path:string,expected:string,bytes:number){const s=await store(db),r=await s.download(path);if(r.error||!r.data||r.data.size!==bytes||r.data.type.split(";")[0]!=="application/zip"||digest(Buffer.from(await r.data.arrayBuffer()))!==expected)throw Error("bundle_readback");return s}
export async function executeBundle(db:DB,owner:string,id:string,raw:BundleBrief,expected:string){
 const brief=bundleBrief.parse(raw),kind=brief.kind;if(!await bundlePolicy(db,kind))throw Error("bundle_policy_disabled");
 const proof=await bundleProof(db,owner,brief),plan=bundleHash(owner,brief,proof);if(plan!==expected)throw Error("bundle_quote_changed");
 const b=await store(db),r=await transitionBundle(db,owner,id,kind,plan,"reserve",{p_brief:{brief,proof}});
 if(r.state!=="reserved"||r.idempotent===true)return {state:r.state,idempotent:true,credits:bundleCredits[kind]};
 let filePath:string|undefined;
 try{
  const files=brief.kind==="brand_kit"?await buildBrandFiles(brief):buildCampaignFiles(brief,...await Promise.all(proof.map(p=>sourceBytes(db,owner,p))) as [Buffer,Buffer]);
  const bytes=buildBundleZip(files),hash=digest(bytes);filePath="bundle/"+owner+"/"+id+"/"+hash+".zip";
  await b.upload(filePath,bytes,{contentType:"application/zip",upsert:false,cacheControl:"0"});await checkReadback(db,filePath,hash,bytes.length);
  const done=await transitionBundle(db,owner,id,kind,plan,"settle",{p_sha:hash,p_bytes:bytes.length});return {state:done.state,credits:bundleCredits[kind],providerCostMicroUsd:0};
 }catch{
  try{const state=await db.from(table).select("state").eq("id",id).eq("user_id",owner).maybeSingle();if(state.error||!state.data)throw Error("bundle_state");if(state.data.state==="settled")return {state:"settled",credits:bundleCredits[kind],providerCostMicroUsd:0};if(state.data.state==="reserved"){const c=await transitionBundle(db,owner,id,kind,plan,"cancel");if(c.state==="cancelled"&&filePath)await b.remove([filePath]);return {state:"cancelled",creditsReleased:bundleCredits[kind]}}}catch{/* preserve held state when transaction outcome is unknown */}
  return {state:"reconciliation_required"};
 }
}
export async function signBundle(db:DB,owner:string,id:string){
 uid.parse(owner);uid.parse(id);const r=await db.from(table).select("id,kind,state,credits,artifact_sha,artifact_bytes,artifact_path").eq("id",id).eq("user_id",owner).maybeSingle(),j=r.data;if(r.error||!j||j.state!=="settled")return null;
 if(!["brand_kit","campaign"].includes(j.kind)||j.credits!==bundleCredits[j.kind as BundleKind]||!sha.safeParse(j.artifact_sha).success||!Number.isSafeInteger(j.artifact_bytes)||j.artifact_bytes<1024||j.artifact_bytes>45000000||j.artifact_path!=="bundle/"+owner+"/"+id+"/"+j.artifact_sha+".zip")throw Error("bundle_delivery_scope");
 const s=await checkReadback(db,j.artifact_path,j.artifact_sha,j.artifact_bytes),signed=await s.createSignedUrl(j.artifact_path,60,{download:true});if(signed.error||!signed.data?.signedUrl)throw Error("bundle_sign");const u=new URL(signed.data.signedUrl);if(u.origin!==origin||u.pathname!=="/storage/v1/object/sign/"+bucket+"/"+j.artifact_path||!u.searchParams.get("token"))throw Error("bundle_sign_scope");
 return {id,url:u.href,sha256:j.artifact_sha,bytes:j.artifact_bytes};
}
export async function expireBundleReservations(db:DB,owner:string){const r=await db.from(table).select("id,kind,plan_hash").eq("user_id",owner).eq("state","reserved").lte("expires_at",new Date().toISOString()).limit(5);if(r.error)throw Error("bundle_expiry");for(const j of r.data??[])await transitionBundle(db,owner,j.id,j.kind,j.plan_hash,"cancel")}
