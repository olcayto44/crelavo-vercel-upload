import {z} from "zod";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
import {validatePlatformFormat} from "@/lib/connected-account-automation";
import type {ConnectedProvider} from "@/lib/connected-account-constants";
export const dynamic="force-dynamic";
const channels=["Instagram","TikTok","YouTube","Facebook","Pinterest","Google Ads","Trendyol","Amazon","Shopify","WooCommerce","Website"] as const;
const mappings:Partial<Record<typeof channels[number],ConnectedProvider>>={Instagram:"instagram",TikTok:"tiktok",YouTube:"youtube",Facebook:"meta",Pinterest:"pinterest",Shopify:"shopify",WooCommerce:"woocommerce"};
const fields={workspaceId:z.string().uuid(),title:z.string().trim().min(1).max(160),channel:z.enum(channels),caption:z.string().trim().min(1).max(4000),format:z.enum(["9:16","16:9","1:1","4:5","image"]),productRef:z.string().trim().max(200)};
const schema=z.discriminatedUnion("action",[z.strictObject({action:z.literal("create"),...fields}),z.strictObject({action:z.literal("edit"),id:z.string().uuid(),revision:z.number().int().positive(),...fields}),z.strictObject({action:z.enum(["approve_content","archive"]),id:z.string().uuid(),revision:z.number().int().positive()})]);
const enabled=()=>process.env.VERCEL_ENV!=="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://bwzxdxqgrgbsvndinmrv.supabase.co"&&process.env.CRELAVO_BUSINESS_ENTITLEMENTS_READ_ENABLED==="1"&&process.env.CRELAVO_BUSINESS_BRAND_TEST_ENABLED==="1";
async function owner(request:Request){const token=bearerTokenFromRequest(request);if(!token)return null;const r=await supabaseAdmin().auth.getUser(token);return !r.error&&r.data.user?.email_confirmed_at?r.data.user.id:null}
export async function GET(request:Request){
 try{const user=await owner(request);if(!user)return noStoreJson({error:"Verified session required."},{status:401});
 if(!enabled())return noStoreJson({status:"disabled",brands:[],campaigns:[],publishingEnabled:false});
 const db=supabaseAdmin();
 const [brands,campaigns]=await Promise.all([db.from("business_brand_workspaces").select("id,name").eq("user_id",user).is("archived_at",null).limit(20),db.from("business_campaign_drafts").select("id,workspace_id,title,channel,caption,format,product_ref,revision,state").eq("user_id",user).neq("state","archived").order("updated_at",{ascending:false}).limit(100)]);
 if(brands.error||campaigns.error)return noStoreJson({error:"Campaign records unavailable."},{status:503});
 return noStoreJson({status:"ready",brands:brands.data??[],campaigns:campaigns.data??[],publishingEnabled:false});
 }catch{return noStoreJson({error:"Campaign records unavailable."},{status:503})}
}
export async function POST(request:Request){
 try{const user=await owner(request);if(!user)return noStoreJson({error:"Verified session required."},{status:401});if(!enabled())return noStoreJson({error:"Campaign pilot disabled."},{status:503});
 const rate=rateLimit({key:"business-campaign:"+user,limit:12,windowMs:60000});if(!rate.allowed)return rateLimitResponse(rate.resetAt);
 const raw=await request.text();if(raw.length>14000)return noStoreJson({error:"Request too large."},{status:413});
 const p=schema.safeParse(JSON.parse(raw));if(!p.success)return noStoreJson({error:"Invalid campaign request."},{status:400});
 const v=p.data,db=supabaseAdmin();
 let warnings:string[]=[];
 const result= v.action==="create"||v.action==="edit"?await (async()=>{const provider=mappings[v.channel];if(provider)warnings=validatePlatformFormat({provider,jobType:"export_ready",caption:v.caption,aspectRatio:v.format==="image"?"":v.format,productId:v.productRef}).warnings;return db.rpc("business_save_campaign",{p_user:user,p_workspace:v.workspaceId,p_id:v.action==="edit"?v.id:null,p_revision:v.action==="edit"?v.revision:null,p_title:v.title,p_channel:v.channel,p_caption:v.caption,p_format:v.format,p_product:v.productRef})})():await db.rpc("business_review_campaign",{p_user:user,p_id:v.id,p_revision:v.revision,p_action:v.action});
 if(result.error){const known=["creative_term_inactive","brand_not_found","campaign_limit","campaign_revision_conflict"];const reason=known.find(k=>result.error.message===k);return noStoreJson({error:reason??"Campaign change could not be confirmed."},{status:reason?409:503})}
 return noStoreJson({result:result.data,warnings,publishingEnabled:false});
 }catch{return noStoreJson({error:"Campaign change could not be confirmed."},{status:503})}
}
