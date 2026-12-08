import {modelLocales,modelPath,modelAlternates,modelLanguageTags,type ModelLocale} from "./ai-models";
export {modelLocales,modelPath,modelAlternates,modelLanguageTags,type ModelLocale};
export const publicModels=[
 {id:"magi-2",name:"MAGI-2",maker:"Sand AI",category:"video",format:"1080p · 4 s · 16:9 / 9:16 / 1:1",credits:600},
 {id:"wan-2.2",name:"Wan 2.2 Turbo",maker:"Wan / fal",category:"video",format:"480p · 5 s · 16:9",credits:200},
 {id:"runway-gen4.5",name:"Runway Gen-4.5",maker:"Runway",category:"video",format:"720p · 5 s · 16:9",credits:1200},
 {id:"heygen",name:"HeyGen",maker:"HeyGen",category:"avatar",format:"AI avatar / talking video",credits:null}
] as const;
export type PublicModel=typeof publicModels[number];
export function getPublicModel(id:string){return publicModels.find(m=>m.id===id)}
export function parseModelPath(path:string){
 const m=/^\/(?:(tr|de|fr|zh)\/)?models(?:\/([^/]+))?\/?$/.exec(path);if(!m)return null;
 const id=m[2];if(id&&!getPublicModel(id))return null;
 return {locale:(m[1]||"en") as ModelLocale,id};
}
export const publicModelPaths=modelLocales.flatMap(locale=>[modelPath(locale),...publicModels.map(m=>modelPath(locale,m.id))]);
export const modelText={
 en:{catalog:"AI Models",intro:"Explore AI video and avatar models and compare the available Studio options.",studio:"Open Studio",all:"All AI models",limited:"Limited production access. Studio confirms current availability, credits and capacity before you approve.",draft:"Avatar production access and pricing must be confirmed in Studio. This page does not start generation.",credits:"credits per request",format:"Initial Studio format",other:"Explore other models",video:"Text-to-video generation",avatar:"Avatar and talking-video planning",home:"Home"},
 tr:{catalog:"Yapay zekâ modelleri",intro:"Video ve avatar modellerini keşfedin, Studio seçeneklerini karşılaştırın.",studio:"Studio'yu aç",all:"Tüm yapay zekâ modelleri",limited:"Sınırlı üretim erişimi. Studio, onayınızdan önce güncel erişimi, kredi tutarını ve kapasiteyi doğrular.",draft:"Avatar üretim erişimi ve fiyatı Studio'da doğrulanmalıdır. Bu sayfa üretim başlatmaz.",credits:"kredi / üretim",format:"Başlangıç üretim formatı",other:"Diğer modelleri keşfet",video:"Metinden video üretimi",avatar:"Avatar ve konuşan video planlaması",home:"Ana sayfa"},
 de:{catalog:"KI-Modelle",intro:"Entdecke KI-Video- und Avatar-Modelle und vergleiche die Studio-Optionen.",studio:"Studio öffnen",all:"Alle KI-Modelle",limited:"Begrenzter Produktionszugang. Studio prüft Verfügbarkeit, Credits und Kapazität vor deiner Bestätigung.",draft:"Avatar-Zugang und Preise werden in Studio geprüft. Diese Seite startet keine Generierung.",credits:"Credits pro Auftrag",format:"Studio-Startformat",other:"Weitere Modelle entdecken",video:"Text-zu-Video",avatar:"Avatar- und Sprechvideo-Planung",home:"Startseite"},
 fr:{catalog:"Modèles IA",intro:"Explorez les modèles vidéo et avatar et comparez les options du Studio.",studio:"Ouvrir Studio",all:"Tous les modèles IA",limited:"Accès limité à la production. Studio vérifie la disponibilité, les crédits et la capacité avant votre confirmation.",draft:"L’accès et le prix des avatars doivent être confirmés dans Studio. Cette page ne lance aucune génération.",credits:"crédits par demande",format:"Format initial du Studio",other:"Découvrir les autres modèles",video:"Génération texte-vers-vidéo",avatar:"Planification avatar et vidéo parlante",home:"Accueil"},
 zh:{catalog:"AI 模型",intro:"探索 AI 视频和数字人模型，比较 Studio 制作选项。",studio:"打开 Studio",all:"全部 AI 模型",limited:"制作访问有限。Studio 会在确认前检查实时可用性、积分和容量。",draft:"数字人制作权限和价格须在 Studio 确认。本页面不会启动生成。",credits:"积分 / 次",format:"Studio 初始格式",other:"探索其他模型",video:"文本生成视频",avatar:"数字人与口播视频规划",home:"首页"}
} as const;
