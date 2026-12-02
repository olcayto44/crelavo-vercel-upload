import {CATEGORIES} from "@/lib/crelavo/categoryCatalog";
import {productionTypes,packagesForType} from "@/lib/production";
import {categoryPublicPaths,categoryWorkspace} from "@/lib/category-public-routes";
import {categoryLanguagePaths} from "@/lib/category-global-content";
import {getProductionCapability} from "@/lib/studio-agent/capability-registry";
import {videoModels} from "@/lib/studio-agent/central-video-policy";
const priority=["video","video_tools","video_clipping","image","voice_clone","ai_agent","avatar","lip_sync","virtual_model_studio","visual_clone","music_video","website","campaign","brand_kit","talking_video","animation","cinematic_video","drama","anime_short_film","stickman_animation","studio","localization","cultural_localization","ad_score_checker","live_sales_agent","drone_video","saas","mobile_app"];
const normalize=(s:string)=>s.toLowerCase().trim().replace(/[^a-z0-9]+/g," ").trim();
// Read-only inventory. Never reconcile distinct billing products automatically.
export function categoryConnectionInventory(){
 return priority.map((id,index)=>{
  const category=CATEGORIES.find(c=>c.id===id);
  if(!category||!productionTypes.some(p=>p.id===id)||!categoryPublicPaths[id])throw Error("category_connection_missing:"+id);
  const capability=getProductionCapability(id),legacy=packagesForType(id);
  const studioPacks=category.packs.map(p=>{
   const matches=legacy.filter(l=>normalize(l.name)===normalize(p.label));
   const comparison:"subscription_review"|"unmapped"|"same_label_and_credits"|"credit_difference"=category.billing==="subscription"?"subscription_review":matches.length!==1?"unmapped":matches[0].credits===p.credits?"same_label_and_credits":"credit_difference";
   return {id:p.id,label:p.label,credits:p.credits,priceLabel:p.priceLabel,comparison,legacyMatches:matches.map(l=>({id:l.id,credits:l.credits}))};
  });
  return {id,label:category.label,priority:index+1,billing:category.billing,publicPath:categoryPublicPaths[id],workspace:categoryWorkspace(id),languagePaths:categoryLanguagePaths(id),adminJobsPath:"/admin/productions?category="+encodeURIComponent(id),studioPacks,legacyPacks:legacy.map(p=>({id:p.id,label:p.name,credits:p.credits})),centralRoutes:capability.productionRoutes.routes,models:capability.modelOptions,fieldCount:capability.fields.length,executionReady:false as const,providerTransferReady:false as const};
 });
}
export function categoryVideoSettingsInventory(){
 return videoModels.map(m=>({id:m.id,label:m.label,provider:m.provider,providerCostMicroUSDPerSecond:m.id==="magi-2"?80000:null,centralQuoteDuration:{min:4,max:30},centralQuoteAspects:["16:9","9:16","1:1"],modelLimitsVerified:false as const,dispatchEnabled:false as const}));
}
