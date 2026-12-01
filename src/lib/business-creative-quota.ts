// Pure quota arithmetic only; persistence and atomic reservation must precede production.
export type CreativeQuota={images:number;videos:number;seconds:number};
export function validQuota(q:CreativeQuota){return [q.images,q.videos,q.seconds].every(n=>Number.isSafeInteger(n)&&n>=0)}
export function assessCreativeQuota(limit:CreativeQuota,used:CreativeQuota,reserved:CreativeQuota,request:CreativeQuota){
 if(![limit,used,reserved,request].every(validQuota))return {allowed:false as const,reason:"invalid_quantity" as const};
 if(request.images===0&&request.videos===0&&request.seconds===0)return {allowed:false as const,reason:"empty_request" as const};
 if((request.videos===0)!==(request.seconds===0))return {allowed:false as const,reason:"video_duration_required" as const};
 const remaining={images:limit.images-used.images-reserved.images,videos:limit.videos-used.videos-reserved.videos,seconds:limit.seconds-used.seconds-reserved.seconds};
 if(Object.values(remaining).some(n=>!Number.isSafeInteger(n)||n<0))return {allowed:false as const,reason:"inconsistent_balance" as const};
 if(request.images>remaining.images||request.videos>remaining.videos||request.seconds>remaining.seconds)return {allowed:false as const,reason:"insufficient_allowance" as const,remaining};
 return {allowed:true as const,remaining:{images:remaining.images-request.images,videos:remaining.videos-request.videos,seconds:remaining.seconds-request.seconds}};
}
