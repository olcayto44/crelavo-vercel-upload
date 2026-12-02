import {categoryConnectionInventory} from "./category-connection-inventory";
import {getProductionCapability} from "./studio-agent/capability-registry";
// This is an engineering inventory, not a live health check or permission to dispatch.
const groups=[
 {id:"video-edit",label:"Video düzenleme ve Shorts",categories:["video_tools","video_clipping"],next:"Kaynak doğrulama, ücretli dönüşüm ve gerçek Studio teslimatı"},
 {id:"video",label:"AI Video oluşturma",categories:["video","animation","cinematic_video","drama","anime_short_film","stickman_animation","drone_video"],next:"Merkezi sağlayıcı, referans, onay ve gerçek çıktı"},
 {id:"image",label:"Görsel oluşturma ve düzenleme",categories:["image","brand_kit","visual_clone","virtual_model_studio"],next:"Referanslı üretim, proje kayıt ve doğrulanmış görsel teslimi"},
 {id:"voice",label:"Ses, Avatar ve Influencer",categories:["voice_clone","avatar","lip_sync","talking_video","ai_agent"],next:"Ses/karakter izinleri, gerçek sağlayıcı ve tutarlılık"},
 {id:"other",label:"Website ve diğer kategoriler",categories:["website","music_video","campaign","studio","localization","cultural_localization","ad_score_checker","live_sales_agent","saas","mobile_app"],next:"Kategoriye özgü üretim, düzenleme ve müşteri çıktısı"},
 {id:"commerce",label:"Ticari sistem ve yönetim",categories:[],next:"Whop ödeme kanıtı, abonelik hakları, kredi ve maliyet mutabakatı"},
 {id:"seo",label:"SEO, GEO ve tasarım",categories:[],next:"Beş dil, 140 URL, gerçek içerik/görsel ve tarayıcı kabulü"},
 {id:"acceptance",label:"Toplu kabul ve canlı yayın",categories:[],next:"İzole üretim, gerçek müşteri, güvenlik ve açık yayın onayı"}
] as const;
export function releaseWorkstreamInventory(){
 const inventory=categoryConnectionInventory();
 const ids=groups.flatMap(g=>[...g.categories]);
 if(ids.length!==inventory.length||new Set(ids).size!==ids.length||inventory.some(c=>!ids.some(id=>id===c.id)))throw Error("release_category_coverage");
 return groups.map(g=>{
  const rows=inventory.filter(c=>g.categories.some(id=>id===c.id)).map(c=>{
   const capability=getProductionCapability(c.id);
   return {id:c.id,label:c.label,workspace:c.workspace,publicPath:c.publicPath,localOperations:capability.operations.filter(o=>o.evidence==="local_editor_implemented").length,adapterOperations:capability.operations.filter(o=>o.evidence==="provider_adapter_coded").length,codedRoutes:c.centralRoutes.length,tariffReview:c.studioPacks.filter(p=>p.comparison!=="same_label_and_credits").length,executionReady:false as const};
  });
  return {id:g.id,label:g.label,next:g.next,rows,categoryCount:rows.length,verifiedRelease:false as const};
 });
}
