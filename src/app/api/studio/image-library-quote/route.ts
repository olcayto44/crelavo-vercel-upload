import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit,rateLimitResponse,rejectSuspiciousText} from "@/lib/security";
import {validateProductionSafety} from "@/lib/content-safety";
import {stageTariff,stageSelectedImageProvider} from "@/lib/studio-agent/stage-environment";
import {prepareLibraryImageStage,publicLibraryImageQuote} from "@/lib/studio-image-library-stage-plan";
import {z} from "zod";
export const runtime="nodejs";export const dynamic="force-dynamic";
const id=z.string().uuid(),schema=z.strictObject({draft:z.strictObject({jobId:id,category:z.enum(["image","brand_kit","visual_clone","virtual_model_studio"]),title:z.string().trim().min(1).max(160),brief:z.string().trim().min(3).max(1000),aspect:z.enum(["1:1","16:9","4:3","3:2","2:3","3:4","9:16","21:9"]),count:z.number().int().min(1).max(4),autoResume:z.literal(false)}),reference:z.strictObject({itemId:id,version:z.number().int().positive(),mediaId:id})});
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
export async function POST(req:Request){
 if(process.env.VERCEL_ENV==="production"||process.env.NEXT_PUBLIC_SUPABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||process.env.CRELAVO_STUDIO_IMAGE_LIBRARY_QUOTE_TEST_ENABLED!=="1")return reply({ok:false,code:"library_quote_disabled"},503);
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({ok:false,code:"invalid_origin"},403);
 const token=bearerTokenFromRequest(req);if(!token)return reply({ok:false,code:"sign_in"},401);
 try{
  const db=supabaseAdmin(),auth=await db.auth.getUser(token),u=auth.data.user;
  if(auth.error||!u?.id||!(u.email_confirmed_at||u.confirmed_at))return reply({ok:false,code:"verified_session_required"},401);
  if(u.id!==process.env.CRELAVO_STUDIO_VIDEO_EDIT_QUOTE_CANARY_ID)return reply({ok:false,code:"test_account_required"},403);
  const rate=rateLimit({key:"library-image-quote:"+u.id,limit:6,windowMs:60000});if(!rate.allowed)return rateLimitResponse(rate.resetAt);
  const reader=req.body?.getReader();if(!reader)return reply({ok:false,code:"invalid_input"},400);
  const chunks:Uint8Array[]=[];let size=0;
  try{for(;;){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>8192)return reply({ok:false,code:"invalid_input"},413);chunks.push(part.value);}}finally{await reader.cancel().catch(()=>{});}
  let parsed;try{parsed=schema.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));}catch{return reply({ok:false,code:"invalid_input"},400);}
  if(!parsed.success)return reply({ok:false,code:"invalid_input"},400);
  const v=parsed.data,tariff=stageTariff();
  if(!tariff)return reply({ok:false,code:"draft_tariff_required"},503);
  if(!validateProductionSafety([v.draft.title,v.draft.brief]).ok||!rejectSuspiciousText([v.draft.title,v.draft.brief]).ok)return reply({ok:false,code:"invalid_brief"},400);
  const owner=u.id;
  const plan=await prepareLibraryImageStage({owner,...v,provider:stageSelectedImageProvider()},tariff,async(uid,ref)=>{
   const item=await db.from("studio_library_items").select("*").eq("id",ref.itemId).eq("user_id",uid).single();
   const link=await db.from("studio_library_media_links").select("*").eq("item_id",ref.itemId).eq("user_id",uid).eq("version",ref.version).eq("media_id",ref.mediaId).single();
   const asset=await db.from("model_media_assets").select("*").eq("id",ref.mediaId).eq("user_id",uid).single();
   const permission=await db.from("studio_library_permissions").select("*").eq("media_id",ref.mediaId).eq("user_id",uid).single();
   if(item.error||link.error||asset.error||permission.error)throw Error("reference_unavailable");
   return {item:item.data,link:link.data,asset:asset.data,permission:permission.data};
  },async(uid,key)=>{
   if(uid!==owner||!key.startsWith(uid+"/"))throw Error("reference_scope");
   const bucket=await db.storage.getBucket("model-original-quarantine");if(bucket.error||bucket.data?.public!==false)throw Error("private_bucket_required");
   const result=await db.storage.from("model-original-quarantine").download(key);
   if(result.error||!result.data||result.data.size>25000000)throw Error("reference_unavailable");
   return Buffer.from(await result.data.arrayBuffer());
  });
  const latest=await db.auth.getUser(token);if(latest.error||latest.data.user?.id!==owner)return reply({ok:false,code:"session_changed"},401);
  return reply({ok:true,quote:publicLibraryImageQuote(plan),draftTariffOnly:true});
 }catch{return reply({ok:false,code:"reference_quote_unavailable"},409);}
}
