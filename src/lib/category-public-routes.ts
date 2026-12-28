// Reuse existing public routes; no new competing URLs. IDs stay stable.
export const categoryPublicPaths:Record<string,string>={
  "website": "/ai-website-builder",
  "saas": "/products/saas",
  "mobile_app": "/ai-app-builder",
  "admin_project": "/products/admin-project",
  "video": "/ai-video-generator",
  "talking_video": "/products/advanced-talking-video",
  "documentary": "/products/documentary",
  "animation": "/products/animation",
  "music_video": "/products/ai-music-video",
  "drama": "/products/drama",
  "cinematic_video": "/products/cinematic-video",
  "video_clipping": "/products/video-clipping",
  "video_tools": "/products/video-tools",
  "campaign": "/ai-ecommerce-campaign-generator",
  "ad_score_checker": "/ai-ad-performance-score-checker",
  "campaign_calendar": "/ai-campaign-calendar",
  "ai_agent": "/products/ai-agents",
  "localization": "/products/global-localization",
  "cultural_localization": "/ai-cultural-localization",
  "live_sales_agent": "/products/live-sales-agent",
  "avatar": "/products/avatar",
  "lip_sync": "/products/lip-sync",
  "voice_clone": "/products/voice-clone",
  "visual_clone": "/products/visual-clone",
  "image": "/products/image",
  "brand_kit": "/ai-brand-kit-builder",
  "document_pack": "/products/document-pack",
  "anime_short_film": "/products/anime-short-film",
  "animal_video": "/products/animal-video",
  "nature_video": "/products/nature-video",
  "planet_space_video": "/products/planet-space-video",
  "drone_video": "/products/drone-video",
  "stickman_animation": "/products/stickman-animation",
  "studio": "/products/series-film-studio",
  "crelavo_academy": "/crelavo-academy",
  "community_showcase": "/community-showcase",
  "virtual_model_studio": "/ai-virtual-model-studio"
};
export function categoryForPublicPath(path:string){return Object.keys(categoryPublicPaths).find(id=>categoryPublicPaths[id]===path)}
export function categoryWorkspace(id:string){return "/dashboard/studio/"+encodeURIComponent(id.replace(/_/g,"-"))}

// Retired marketing categories remain reachable by old links, but must not be indexed.
export const retiredCategoryIds = ["admin_project","animal_video","nature_video","planet_space_video","crelavo_academy"] as const;
export function isRetiredCategory(id:string):boolean{return (retiredCategoryIds as readonly string[]).includes(id)}

export const activeCategoryCount = Object.keys(categoryPublicPaths).filter(id => !isRetiredCategory(id)).length;
