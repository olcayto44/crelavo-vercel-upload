import {z} from "zod";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
export const dynamic="force-dynamic";
const enabled=()=>process.env.VERCEL_ENV!=="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://bwzxdxqgrgbsvndinmrv.supabase.co"&&process.env.CRELAVO_BUSINESS_ENTITLEMENTS_READ_ENABLED==="1"&&process.env.CRELAVO_BUSINESS_BRAND_TEST_ENABLED==="1";
const schema=z.strictObject({workspaceId:z.string().uuid(),sku:z.string().trim().min(1).max(120),name:z.string().trim().min(1).max(160),itemId:z.string().uuid(),version:z.number().int().positive(),mediaId:z.string().uuid()});
async function owner(request:Request){const token=bearerTokenFromRequest(request);if(!token)return null;const auth=await supabaseAdmin().auth.getUser(token);return !auth.error&&auth.data.user?.email_confirmed_at?auth.data.user.id:null}
export async function GET(request:Request){
 try{
 const user=await owner(request);if(!user)return noStoreJson({error:"Verified session required."},{status:401});
 if(!enabled())return noStoreJson({status:"disabled",brands:[],products:[],references:[],providerUseEnabled:false});
 const db=supabaseAdmin();
 const [brands,products,items]=await Promise.all([db.from("business_brand_workspaces").select("id,name").eq("user_id",user).is("archived_at",null).limit(20),db.from("business_brand_products").select("id,workspace_id,sku,name,version").eq("user_id",user).is("archived_at",null).limit(100),db.from("studio_library_items").select("id,name,latest_version").eq("user_id",user).eq("kind","object").is("archived_at",null).order("updated_at",{ascending:false}).limit(50)]);
 if(brands.error||products.error||items.error)throw Error("catalog_unavailable");
 const refs:{itemId:string;name:string;version:number;mediaId:string;ordinal:number}[]=[];
 if(items.data?.length){
 const links=await db.from("studio_library_media_links").select("item_id,version,media_id,ordinal").eq("user_id",user).in("item_id",items.data.map(i=>i.id)).limit(1000);
 if(links.error)throw Error("catalog_unavailable");
 const current=(links.data??[]).filter(l=>items.data?.some(i=>i.id===l.item_id&&i.latest_version===l.version));
 const ids=[...new Set(current.map(l=>l.media_id))];
 if(ids.length){
 const [media,permissions]=await Promise.all([db.from("model_media_assets").select("id").eq("user_id",user).eq("kind","image").eq("state","verified").not("sha256","is",null).in("id",ids),db.from("studio_library_permissions").select("media_id").eq("user_id",user).eq("status","verified").eq("identity_kind","original_or_licensed").eq("face_allowed",false).eq("voice_allowed",false).in("media_id",ids)]);
 if(media.error||permissions.error)throw Error("catalog_unavailable");
 for(const l of current){const i=items.data.find(i=>i.id===l.item_id);if(i&&media.data?.some(m=>m.id===l.media_id)&&permissions.data?.some(p=>p.media_id===l.media_id))refs.push({itemId:i.id,name:i.name,version:l.version,mediaId:l.media_id,ordinal:l.ordinal});}
 }
 }
 return noStoreJson({status:"ready",brands:brands.data??[],products:products.data??[],references:refs,providerUseEnabled:false});
 }catch{return noStoreJson({error:"Product catalog unavailable."},{status:503})}
}
export async function POST(request:Request){
 try{
 const user=await owner(request);if(!user)return noStoreJson({error:"Verified session required."},{status:401});if(!enabled())return noStoreJson({error:"Product pilot disabled."},{status:503});
 const rate=rateLimit({key:"business-product:"+user,limit:10,windowMs:60000});if(!rate.allowed)return rateLimitResponse(rate.resetAt);
 const raw=await request.text();if(raw.length>4000)return noStoreJson({error:"Request too large."},{status:413});
 const p=schema.safeParse(JSON.parse(raw));if(!p.success)return noStoreJson({error:"Invalid product reference."},{status:400});
 const v=p.data,r=await supabaseAdmin().rpc("business_link_product",{p_user:user,p_workspace:v.workspaceId,p_sku:v.sku,p_name:v.name,p_item:v.itemId,p_version:v.version,p_media:v.mediaId});
 if(r.error){const reason=["creative_term_inactive","brand_not_found","product_reference_unverified","product_permission_unverified","product_sku_conflict","product_reference_limit"].find(k=>r.error.message===k);return noStoreJson({error:reason??"Product reference could not be verified."},{status:reason?409:503})}
 return noStoreJson({id:r.data,providerUseEnabled:false});
 }catch{return noStoreJson({error:"Product reference could not be verified."},{status:503})}
}
