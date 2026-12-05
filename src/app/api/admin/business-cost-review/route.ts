import {requireAdminPermission} from "@/lib/admin-guard";
import {readBusinessConfig,businessBudget} from "@/lib/business-sales-config";
import {creativePackages,creativeBudget} from "@/lib/ecommerce-creative-packages";
import {creativeCostEnvelope} from "@/lib/business-cost-policy";
import {centralVideoQuote} from "@/lib/studio-agent/central-video-policy";
import {noStoreJson} from "@/lib/security";
import {z} from "zod";
export const dynamic="force-dynamic";
const rate=z.number().int().min(0).max(1000000000).nullable();
const schema=z.strictObject({packageId:z.enum(["starter","growth","premium"]),billing:z.enum(["monthly","annual"]),paymentFeeBps:z.number().int().min(0).max(10000),affiliateBps:z.number().int().min(0).max(10000),targetMarginBps:z.number().int().min(0).max(10000),fixedCostMicroUSD:z.number().int().min(0).max(1000000000),imageCostMicroUSD:rate,revisionCostMicroUSD:rate,characterCostMicroUSD:rate,brandCostMicroUSD:rate,videoModel:z.enum(["magi-2","hailuo-2.3","runway-gen4.5","wan-2.2"])});
export async function POST(request:Request){
 const access=await requireAdminPermission(request,"owner");if(!access.ok)return access.response;
 const parsed=schema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return noStoreJson({error:"Invalid cost assumptions."},{status:400});
 try{
 const {videoModel,...input}=parsed.data;
 const {config}=await readBusinessConfig();
 const current=config.packages.find(p=>p.id===input.packageId),locked=creativePackages.find(p=>p.id===input.packageId)!;
 if(!current||businessBudget(current.price,input.billing,config.annualDiscount).totalUSD!==creativeBudget(locked.price,input.billing).totalUSD||(["images","videos","minSeconds","maxSeconds","brands","ambassadors","revisions"] as const).some(k=>current[k]!==locked[k]))return noStoreJson({error:"Package version mismatch; cost review required."},{status:409});
 const quote=centralVideoQuote({modelId:videoModel,packId:"controlled_1080p_video_test",prompt:"Cost review only",duration:locked.maxSeconds,aspect:"16:9"},"11111111-1111-4111-8111-111111111111",0);
 const videoSecondCostMicroUSD=quote.providerCostMicroUSD===null?null:Math.ceil(quote.providerCostMicroUSD/locked.maxSeconds);
 const envelope=creativeCostEnvelope({...input,videoSecondCostMicroUSD});
 return noStoreJson({...envelope,videoModel,provider:quote.provider,videoSecondCostMicroUSD,providerCostBasis:quote.providerCostBasis,providerConfigured:quote.providerConfigured,providerCallMade:false,productionEnabled:false,estimateOnly:true});
 }catch{return noStoreJson({error:"Cost review unavailable or assumptions exceed limits."},{status:409})}
}
