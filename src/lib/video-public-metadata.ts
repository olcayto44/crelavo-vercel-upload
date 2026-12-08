type PublicVideo={id:string;title:string;description:string;videoUrl:string;imageUrl?:string;uploadDate:string;duration?:string};
export function publicVideoMetadata(video:PublicVideo,site:string){
 const absolute=(url:string|undefined)=>{
  if(!url)return null;
  try{
   const u=new URL(url,site);
   if(u.protocol!=="https:"||u.username||u.password||u.hash)return null;
   // Private API routes and expiring signed media are not stable crawlable video assets.
   if(u.origin===new URL(site).origin&&/^\/(api|admin|dashboard|auth)(\/|$)/i.test(u.pathname))return null;
   if(/\/storage\/v1\/object\/sign\//i.test(u.pathname))return null;
   if([...u.searchParams.keys()].some(k=>/^(expires|signature|key-pair-id|x-amz-signature|x-amz-expires|x-goog-signature|x-goog-expires|token)$/i.test(k)))return null;
   return u.href;
  }catch{return null}
 };
 const thumbnail=absolute(video.imageUrl),content=absolute(video.videoUrl);
 if(!thumbnail||!content||!video.title.trim()||!video.description.trim()||!Number.isFinite(Date.parse(video.uploadDate)))return null;
 const duration=video.duration&&/^PT(?:\d+H)?(?:\d+M)?(?:\d+(?:\.\d+)?S)?$/.test(video.duration)&&video.duration!=="PT"?video.duration:undefined;
 return {name:video.title,description:video.description,thumbnailUrl:thumbnail,contentUrl:content,uploadDate:new Date(video.uploadDate).toISOString(),...(duration?{duration}:{})};
}
