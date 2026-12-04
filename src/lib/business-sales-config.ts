import {supabaseAdmin} from "@/lib/supabase";
import {creativePackages, type CreativeBilling} from "@/lib/ecommerce-creative-packages";
import {businessCopy,businessLocales,type BusinessLocale} from "@/lib/business-locales";
export type BusinessSeoLocale=Exclude<BusinessLocale,"en">;
export type BusinessLocaleSeo=Record<BusinessSeoLocale,{title:string;description:string}>;
export const defaultLocaleSeo:BusinessLocaleSeo=Object.fromEntries(businessLocales.filter((l):l is BusinessSeoLocale=>l!=="en").map(l=>[l,{title:businessCopy[l].title,description:businessCopy[l].description}])) as BusinessLocaleSeo;
export const BUSINESS_KEY="business_sales_v1";
export type BusinessPhoto={title:string;sector:string;image:string;before?:string};
export type BusinessPackage={id:typeof creativePackages[number]["id"];name:string;price:number;images:number;videos:number;minSeconds:number;maxSeconds:number;brands:number;ambassadors:number;revisions:number};
export type BusinessConfig={heroId:string;galleryIds:string[];headline:string;description:string;seoTitle:string;seoDescription:string;annualDiscount:number;packages:BusinessPackage[];photos:BusinessPhoto[];localeSeo:BusinessLocaleSeo};
export const defaults:BusinessConfig={heroId:"",galleryIds:[],headline:"One brand. Endless creative possibilities.",description:"Plan product images, video ads and coordinated social media campaigns for your business. Share your brand or product link and request a tailored creative proposal.",seoTitle:"AI Marketing Studio | Product Images & Video Ads for Brands | Crelavo",seoDescription:"Explore monthly and annual creative packages for e-commerce, marketplace sellers, social media, websites and agencies. Compare product images, video lengths and brand content options.",annualDiscount:20,packages:creativePackages.map(p=>({...p})),photos:[],localeSeo:defaultLocaleSeo};
function str(v:unknown,min:number,max:number){if(typeof v!=="string"||v.trim().length<min||v.trim().length>max)throw Error("Invalid text length");return v.trim()}
function num(v:unknown,min:number,max:number,integer=true){if(typeof v!=="number"||!Number.isFinite(v)||v<min||v>max||(integer&&!Number.isInteger(v)))throw Error("Invalid number");return v}
function id(v:unknown){const s=str(v,1,160);if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(s))throw Error("Invalid video ID");return s}
function media(v:unknown){const s=str(v,1,800);if(/[\\\u0000-\u0020]/.test(s))throw Error("Invalid image URL");if(/^\/(showcase|images|hero)\/[a-z0-9_./%-]+$/i.test(s)&&!s.includes(".."))return s;const u=new URL(s);if(u.protocol!=="https:"||u.username||u.password)throw Error("Invalid image URL");return u.href}
export function normalizeBusiness(v:unknown):BusinessConfig{
 if(!v||typeof v!=="object"||Array.isArray(v))throw Error("Invalid settings");
 const x=v as Record<string,unknown>;
 if(!Array.isArray(x.galleryIds)||x.galleryIds.length>60||!Array.isArray(x.packages)||x.packages.length!==3||!Array.isArray(x.photos)||x.photos.length>40)throw Error("Invalid list");
 const galleryIds=x.galleryIds.map(id);if(new Set(galleryIds).size!==galleryIds.length)throw Error("Duplicate gallery video");
 const packages=defaults.packages.map(base=>{const p=x.packages as Record<string,unknown>[];const a=p.find(y=>y?.id===base.id);if(!a)throw Error("Missing package");const minSeconds=num(a.minSeconds,1,300),maxSeconds=num(a.maxSeconds,minSeconds,300);return {...base,price:num(a.price,1,100000,false),images:num(a.images,0,100000),videos:num(a.videos,0,10000),minSeconds,maxSeconds,brands:num(a.brands,1,1000),ambassadors:num(a.ambassadors,0,1000),revisions:num(a.revisions,0,100)}});
 const localeSeo={...defaultLocaleSeo};
 if(x.localeSeo!==undefined){if(!x.localeSeo||typeof x.localeSeo!=="object"||Array.isArray(x.localeSeo))throw Error("Invalid locale SEO");const raw=x.localeSeo as Record<string,unknown>;for(const locale of businessLocales){if(locale==="en")continue;const v=raw[locale];if(!v||typeof v!=="object"||Array.isArray(v))throw Error("Missing locale SEO");const s=v as Record<string,unknown>;localeSeo[locale]={title:str(s.title,5,120),description:str(s.description,10,300)};}}
 const photos=x.photos.map(p=>{if(!p||typeof p!=="object")throw Error("Invalid photo");const a=p as Record<string,unknown>;return {title:str(a.title,1,120),sector:str(a.sector,1,80),image:media(a.image),...(a.before?{before:media(a.before)}:{})}});
 return {heroId:x.heroId===""?"":id(x.heroId),galleryIds,headline:str(x.headline,5,150),description:str(x.description,10,600),seoTitle:str(x.seoTitle,5,120),seoDescription:str(x.seoDescription,10,300),annualDiscount:num(x.annualDiscount,0,50),packages,photos,localeSeo};
}
export async function readBusinessConfig(){const r=await supabaseAdmin().from("platform_configs").select("value,updated_at").eq("key",BUSINESS_KEY).maybeSingle();if(r.error)throw r.error;return {config:r.data?normalizeBusiness(r.data.value):defaults,revision:r.data?String(r.data.updated_at):""}}
export async function publicBusinessConfig(){try{return (await readBusinessConfig()).config}catch{return defaults}}
export function businessBudget(price:number,billing:CreativeBilling,discount:number){const cents=Math.round(price*100);const total=billing==="annual"?Math.round(cents*12*(100-discount)/100):cents;return {totalUSD:total/100,monthlyUSD:total/(billing==="annual"?1200:100)}}
