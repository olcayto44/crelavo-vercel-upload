import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
import {z} from "zod";
export const dynamic="force-dynamic";
const input=z.discriminatedUnion("action",[
 z.strictObject({action:z.literal("create"),name:z.string().trim().min(1).max(120),brief:z.string().max(4000)}),
 z.strictObject({action:z.literal("link"),workspaceId:z.string().uuid(),itemId:z.string().uuid(),version:z.number().int().positive()})
]);
async function owner(request:Request){const token=bearerTokenFromRequest(request);if(!token)return null;const r=await supabaseAdmin().auth.getUser(token);return !r.error&&r.data.user?.email_confirmed_at?r.data.user.id:null}
function enabled(){return process.env.VERCEL_ENV!=="production"&&process.env.CRELAVO_BUSINESS_ENTITLEMENTS_READ_ENABLED==="1"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://bwzxdxqgrgbsvndinmrv.supabase.co"&&process.env.CRELAVO_BUSINESS_BRAND_TEST_ENABLED==="1"}
export async function GET(request:Request){
 try{const user=await owner(request);if(!user)return noStoreJson({error:"Verified session required."},{status:401});
 if(!enabled())return noStoreJson({status:"disabled",brands:[],characters:[],library:[]});
 const db=supabaseAdmin();
 const [brands,characters,library]=await Promise.all([
 db.from("business_brand_workspaces").select("id,name,brand_brief").eq("user_id",user).is("archived_at",null).limit(20),
 db.from("business_brand_characters").select("id,workspace_id,item_id,version").eq("user_id",user).is("archived_at",null).limit(20),
 db.from("studio_library_items").select("id,name,latest_version").eq("user_id",user).eq("kind","character").is("archived_at",null).limit(100)]);
 if(brands.error||characters.error||library.error)return noStoreJson({error:"Brand workspace unavailable."},{status:503});
 return noStoreJson({status:"ready",brands:brands.data??[],characters:characters.data??[],library:library.data??[],providerUseEnabled:false});
 }catch{return noStoreJson({error:"Brand workspace unavailable."},{status:503})}
}
export async function POST(request:Request){
 try{const user=await owner(request);if(!user)return noStoreJson({error:"Verified session required."},{status:401});if(!enabled())return noStoreJson({error:"Brand pilot disabled."},{status:503});
 const r=rateLimit({key:"business-brand:"+user,limit:8,windowMs:60000});if(!r.allowed)return rateLimitResponse(r.resetAt);
 const raw=await request.text();if(raw.length>12000)return noStoreJson({error:"Request too large."},{status:413});
 const p=input.safeParse(JSON.parse(raw));if(!p.success)return noStoreJson({error:"Invalid brand request."},{status:400});
 const v=p.data,db=supabaseAdmin(),result=v.action==="create"?await db.rpc("business_create_brand",{p_user:user,p_name:v.name,p_brief:v.brief}):await db.rpc("business_link_character",{p_user:user,p_workspace:v.workspaceId,p_item:v.itemId,p_version:v.version});
 if(result.error){const known=["brand_limit","character_limit","creative_term_inactive","creative_term_conflict","brand_not_found","character_version_unavailable","character_binding_conflict"];const reason=known.find(k=>result.error.message===k);return noStoreJson({error:reason??"Brand change could not be confirmed."},{status:reason?409:503})}
 return noStoreJson({id:result.data,providerUseEnabled:false});
 }catch{return noStoreJson({error:"Brand change could not be confirmed."},{status:503})}
}
