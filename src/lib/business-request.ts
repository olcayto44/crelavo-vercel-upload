export const businessChannels=["Instagram","TikTok","YouTube","Facebook","Pinterest","Google Ads","Trendyol","Amazon","Shopify","WooCommerce","Website"] as const;
export type BusinessRequest={extraImages:number;extraVideos:number;extraSeconds:number;channels:string[];brandCharacter:boolean};
export function normalizeBusinessRequest(value:unknown):BusinessRequest|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const v=value as Record<string,unknown>;
 const quantity=(n:unknown,max:number)=>typeof n==="number"&&Number.isInteger(n)&&n>=0&&n<=max?n:null;
 const extraImages=quantity(v.extraImages,1000),extraVideos=quantity(v.extraVideos,100),extraSeconds=quantity(v.extraSeconds,3000);
 if(extraImages===null||extraVideos===null||extraSeconds===null||typeof v.brandCharacter!=="boolean"||!Array.isArray(v.channels)||v.channels.length>businessChannels.length||v.channels.some(c=>typeof c!=="string"||!businessChannels.some(x=>x===c)))return null;
 return {extraImages,extraVideos,extraSeconds,channels:Array.from(new Set(v.channels as string[])),brandCharacter:v.brandCharacter};
}
export function businessRequestSummary(v:BusinessRequest){return ["Additional images: "+v.extraImages,"Additional videos: "+v.extraVideos,"Additional video seconds: "+v.extraSeconds,"Target channels: "+(v.channels.join(", ")||"not selected"),"Recurring brand character: "+(v.brandCharacter?"requested; rights and scope require approval":"not requested")].join(" | ")}
