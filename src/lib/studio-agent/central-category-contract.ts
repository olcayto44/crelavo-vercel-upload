import {CATEGORIES} from "@/lib/crelavo/categoryCatalog";
export type CentralOperation={operation:string;output:"mp4"|"image"|"zip"|"audio"|"text"|"live";adapter:"website"|"staged_image"|"isolated_video"|"isolated_edit"|"not_implemented";provider:string|null;requiresSourceRights:boolean};
const op=(operation:string,output:CentralOperation["output"],adapter:CentralOperation["adapter"]="not_implemented",provider:string|null=null,requiresSourceRights=false):CentralOperation=>({operation,output,adapter,provider,requiresSourceRights});
const video=()=>op("text_to_video","mp4","isolated_video","runway");
const image=()=>op("image_generate","image","staged_image","minimax_or_stability");
const edit=()=>op("image_edit","image","staged_image","stability",true);
// Each operation has an explicit adapter boundary. A related primitive does not
// imply the entire category can render. No new paid execution is enabled here.
export const centralOperations:Record<string,CentralOperation[]>={
 website:[op("generate_website","zip","website","openai")],
 saas:[op("generate_saas","zip")],
 mobile_app:[op("generate_mobile_app","zip")],
 video:[video(),op("image_to_video","mp4","not_implemented",null,true),op("product_url_to_ad","mp4","not_implemented",null,true),op("article_url_to_video","mp4","not_implemented",null,true),op("trim_verified_video","mp4","isolated_edit","ffmpeg",true)],
 talking_video:[op("talking_scene","mp4","not_implemented",null,true)],
 animation:[op("animated_story","mp4")],
 music_video:[op("music_video","mp4","not_implemented",null,true)],
 drama:[op("episodic_film","mp4")],
 cinematic_video:[op("cinematic_scene","mp4")],
 video_clipping:[op("scene_boundary_analysis","text","isolated_edit","ffmpeg",true),op("trim_verified_video","mp4","isolated_edit","ffmpeg",true),op("semantic_genre_highlights","mp4","not_implemented",null,true),op("authorized_url_import","mp4","not_implemented",null,true)],
 video_tools:[op("trim_verified_video","mp4","isolated_edit","ffmpeg",true),op("motion_control","mp4","not_implemented",null,true),op("extend_video","mp4","not_implemented",null,true)],
 campaign:[op("product_url_to_campaign","mp4","not_implemented",null,true)],
 ad_score_checker:[op("evidence_based_ad_score","text","not_implemented",null,true)],
 ai_agent:[op("brand_agent_content","zip")],
 localization:[op("localize_video","mp4","not_implemented",null,true)],
 cultural_localization:[op("localize_script","text")],
 live_sales_agent:[op("live_avatar_session","live","not_implemented",null,true)],
 avatar:[op("avatar_video","mp4","not_implemented",null,true)],
 lip_sync:[op("lip_sync","mp4","not_implemented",null,true)],
 voice_clone:[op("authorized_voice_clone","audio","not_implemented",null,true)],
 visual_clone:[image(),edit()],
 image:[image(),edit()],
 brand_kit:[op("image_generate","zip","staged_image","minimax_or_stability")],
 anime_short_film:[op("anime_film","mp4")],
 drone_video:[op("drone_style_video","mp4")],
 stickman_animation:[op("stickman_animation","mp4")],
 studio:[op("multi_scene_film","mp4"),op("trailer","mp4"),op("subtitle_and_mix","mp4","not_implemented",null,true)],
 virtual_model_studio:[image()]
};
export function centralCategoryContract(id:string){
 const category=CATEGORIES.find(x=>x.id===id);
 if(!category)return null;
 const operations=centralOperations[id];if(!operations?.length)throw Error("central_category_contract_missing");
 return {id:category.id,label:category.label,billing:category.billing,packageReferences:category.packs.map(p=>({id:p.id,label:p.label,credits:p.credits??null})),operations:operations.map(o=>({...o,requiresExplicitApproval:true,requiresOwnerBinding:true,requiresVerifiedArtifact:true,executionReady:false,tariffApproved:false,automaticFallback:false})),publicReleaseVerified:false as const};
}
export function centralCategoryInventory(){
 if(CATEGORIES.length!==Object.keys(centralOperations).length||CATEGORIES.some(c=>!centralOperations[c.id]))throw Error("central_category_inventory_mismatch");
 return CATEGORIES.map(c=>centralCategoryContract(c.id)!);
}
