import {featuredVideoMirror} from "@/lib/featured-video-mirror.generated";
import type {BusinessConfig} from "@/lib/business-sales-config";
import type {getConfiguredShowcaseVideos} from "@/lib/showcase-video-config";
export function selectBusinessExamples(videos:Awaited<ReturnType<typeof getConfiguredShowcaseVideos>>,config:BusinessConfig){
 return videos.filter(v=>v.publishStatus==="published"&&v.videoUrl&&(config.galleryIds.length?config.galleryIds.includes(v.id):/ad\b|advertis|product|commercial|ugc|ecommerce|fashion|beauty|skincare|perfume|unboxing|earbuds|headphone|soda|ramen|lifestyle|presenter|brand film|gift box|luxury|avatar/i.test(v.title+" "+v.kicker))).sort((a,b)=>config.galleryIds.length?config.galleryIds.indexOf(a.id)-config.galleryIds.indexOf(b.id):Number(Boolean(b.heroEnabled))-Number(Boolean(a.heroEnabled))||(a.heroEnabled&&b.heroEnabled?(a.heroOrder??a.order)-(b.heroOrder??b.order):a.order-b.order)).map(v=>{
 const tag=v.title+" "+v.kicker;
 const category=/ugc|creator|presenter|avatar|try-on/i.test(tag)?"UGC & presenters":/cgi|3d|cinematic|film/i.test(tag)?"Cinematic & CGI":/unboxing|reveal/i.test(tag)?"Unboxing":"Product ads";
 const sector=/skincare|beauty|serum|perfume|lip balm|face mist|cosmetic/i.test(tag)?"Beauty & cosmetics":/fashion|bag|dress|wear|sweater/i.test(tag)?"Fashion & accessories":/earbuds|headphone|tech|electronic/i.test(tag)?"Electronics":/food|ramen|soda|drink|fruit/i.test(tag)?"Food & drink":/dog|pet/i.test(tag)?"Pets":"Other brands";
 const mirror=featuredVideoMirror[v.id];
 return {id:v.id,title:v.title,description:v.description,kicker:v.kicker,videoUrl:mirror?.source===v.videoUrl?mirror.local:v.videoUrl,imageUrl:v.imageUrl,orientation:v.orientation,category,sector};
 });
}
