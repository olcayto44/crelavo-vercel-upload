import {createHash} from "node:crypto";
import {z} from "zod";
import sharp from "sharp";
const text=(min:number,max:number)=>z.string().trim().min(min).max(max).refine(s=>!/[\u0000-\u001f\u007f]/.test(s));
const hex=z.string().regex(/^#[a-fA-F0-9]{6}$/).transform(s=>s.toUpperCase());
const uid=z.string().uuid();
export const bundleKind=z.enum(["brand_kit","campaign"]);
export type BundleKind=z.infer<typeof bundleKind>;
export const bundleCredits={brand_kit:3000,campaign:2500} as const;
const brand=z.strictObject({kind:z.literal("brand_kit"),name:text(2,42),tagline:text(2,85),primary:hex,secondary:hex,accent:hex,font:z.enum(["modern","classic","technical"]),mark:z.enum(["circle","diamond","square"]),locale:z.enum(["tr","en"])});
const campaign=z.strictObject({kind:z.literal("campaign"),name:text(2,42),product:text(2,100),audience:text(3,120),headline:text(3,100),benefit:text(3,180),cta:text(2,32),imageId:uid,videoId:uid,videoLane:z.enum(["wan","runway","avatar"]),locale:z.enum(["tr","en"])});
export const bundleBrief=z.discriminatedUnion("kind",[brand,campaign]);
export type BundleBrief=z.infer<typeof bundleBrief>;
export type BundleFile={name:string;bytes:Buffer};
export type AssetProof={lane:"flux"|"wan"|"runway"|"avatar";id:string;sha:string;bytes:number};
export const digest=(b:Buffer|string)=>createHash("sha256").update(b).digest("hex");
export function bundleHash(owner:string,b:BundleBrief,proof:AssetProof[]){uid.parse(owner);return digest(JSON.stringify({version:"studio-bundle-v1",owner,brief:bundleBrief.parse(b),proof,credits:bundleCredits[b.kind]}))}
const xml=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]!));
const utf=(name:string,s:string):BundleFile=>({name,bytes:Buffer.from(s,"utf8")});
function luminance(c:string){const v=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2]}
export function contrast(a:string,b:string){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
const ink=(color:string)=>contrast(color,"#FFFFFF")>=contrast(color,"#000000")?"#FFFFFF":"#000000";
function svg(width:number,height:number,body:string){return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'">'+body+'</svg>'}
function mark(shape:string,color:string,x:number,y:number,size:number){return shape==="circle"?'<circle cx="'+(x+size/2)+'" cy="'+(y+size/2)+'" r="'+size/2+'" fill="'+color+'"/>':shape==="diamond"?'<path d="M '+(x+size/2)+' '+y+' L '+(x+size)+' '+(y+size/2)+' '+(x+size/2)+' '+(y+size)+' '+x+' '+(y+size/2)+' Z" fill="'+color+'"/>':'<rect x="'+x+'" y="'+y+'" width="'+size+'" height="'+size+'" rx="'+size*.15+'" fill="'+color+'"/>'}
export async function buildBrandFiles(b:z.infer<typeof brand>):Promise<BundleFile[]>{
 const tr=b.locale==="tr",font={modern:"Arial, sans-serif",classic:"Georgia, serif",technical:"Courier New, monospace"}[b.font],fg=ink(b.secondary);
 const title=xml(b.name),tag=xml(b.tagline),initial=xml(Array.from(b.name)[0].toUpperCase()),fs=Math.min(100,Math.floor(1200/(Array.from(b.name).length*.64)));
 const logo=(color:string,wordColor:string)=>svg(1600,360,mark(b.mark,color,40,50,250)+'<text x="165" y="225" font-size="116" font-family="'+font+'" font-weight="700" fill="'+ink(color)+'" text-anchor="middle">'+initial+'</text><text x="330" y="218" font-size="'+fs+'" font-weight="700" font-family="'+font+'" fill="'+wordColor+'">'+title+'</text>');
 const primary=logo(b.primary,b.secondary),black=logo("#000000","#000000"),white=logo("#FFFFFF","#FFFFFF");
 const avatar=svg(512,512,mark(b.mark,b.primary,16,16,480)+'<text x="256" y="340" font-size="250" font-weight="700" font-family="'+font+'" fill="'+ink(b.primary)+'" text-anchor="middle">'+initial+'</text>');
 const bsize=Math.min(80,Math.floor(1050/(Array.from(b.name).length*.63)));
 const banner=svg(1200,628,'<rect width="1200" height="628" fill="'+b.secondary+'"/><path d="M880 0H1200V628H570Z" fill="'+b.primary+'"/>'+mark(b.mark,b.accent,70,70,110)+'<text x="70" y="315" font-family="'+font+'" font-size="'+bsize+'" font-weight="700" fill="'+fg+'">'+title+'</text><text x="70" y="425" font-family="'+font+'" font-size="'+Math.min(32,Math.floor(1000/(Array.from(b.tagline).length*.62)))+'" fill="'+fg+'">'+tag+'</text>');
 const files=[utf("logo-primary.svg",primary),utf("logo-black.svg",black),utf("logo-white.svg",white),utf("profile-icon.svg",avatar),utf("social-banner.svg",banner),utf("brand-tokens.json",JSON.stringify({name:b.name,tagline:b.tagline,palette:{primary:b.primary,secondary:b.secondary,accent:b.accent},fontFamily:font,mark:b.mark,contrast:{primary:ink(b.primary),secondary:fg,accent:ink(b.accent)}},null,2)),utf("brand.css",":root{--brand-primary:"+b.primary+";--brand-secondary:"+b.secondary+";--brand-accent:"+b.accent+";--brand-font:"+font+";}"),utf("brand-guidelines.md","# "+b.name+"\n\n"+b.tagline+"\n\n"+(tr?"## Renk paleti":"## Palette")+"\n\n- "+b.primary+"\n- "+b.secondary+"\n- "+b.accent+"\n\n"+(tr?"## Tipografi ve kullanım\n\n":"## Typography and usage\n\n")+font+"\n\n"+(tr?"Logo etrafında işaret genişliğinin dörtte biri kadar boşluk bırakın. Beyaz logoyu koyu arka planda kullanın. SVG dosyaları düzenlenebilir. Bu geometrik kelime logosu özgünlük veya marka tescili garantisi vermez; yazı tipi dosyaları dahil değildir.":"Keep clear space around the logo equal to one quarter of the mark width. Use the white logo on a dark background. SVG files are editable. This geometric wordmark does not guarantee trademark clearance or uniqueness; font binaries are not included."))];
 for(const [name,src] of [["logo-primary.png",primary],["logo-black.png",black],["logo-white.png",white],["profile-icon.png",avatar],["social-banner.png",banner]]){const bytes=await sharp(Buffer.from(src)).png().toBuffer();const info=await sharp(bytes).metadata();if(info.format!=="png"||!info.width||!info.height||bytes.length<512)throw Error("bundle_png_invalid");files.push({name,bytes});}
 return files;
}
function csvCell(s:string){return '"'+(/^[=+\-@]/.test(s)?"'":"")+s.replace(/"/g,'""')+'"'}
export function buildCampaignFiles(b:z.infer<typeof campaign>,image:Buffer,video:Buffer):BundleFile[]{
 const tr=b.locale==="tr";if(image.length<16||video.length<1024)throw Error("bundle_media_invalid");
 const copy=[{channel:"Instagram",headline:b.headline,body:b.benefit,cta:b.cta},{channel:"TikTok",headline:b.headline,body:b.product+" — "+b.benefit,cta:b.cta},{channel:"YouTube Shorts",headline:b.headline,body:b.benefit,cta:b.cta}];
 const days=[["1","Instagram","Creative launch"],["2","TikTok","Short video"],["3","Instagram","Benefit reminder"],["4","YouTube Shorts","Video"],["5","Instagram","Audience feedback"],["6","TikTok","CTA test"],["7","All","Review actual results"]];
 return [{name:"creative.png",bytes:image},{name:"creative.mp4",bytes:video},utf("ad-copy.json",JSON.stringify(copy,null,2)),utf("campaign-brief.md","# "+b.name+" — "+b.product+"\n\n"+(tr?"Hedef kitle: ":"Audience: ")+b.audience+"\n\n"+b.headline+"\n\n"+b.benefit+"\n\n"+b.cta+"\n\n"+(tr?"Mevcut, doğrulanmış müşteri görseli ve videosu dahil. Yayınlama, ürün URL'si taraması veya dönüşüm garantisi yoktur.":"Includes the customer's existing verified image and video. No publishing, product URL scraping or conversion guarantee.")),utf("publication-calendar.csv",["day,channel,activity",...days.map(d=>d.map(csvCell).join(","))].join("\n")),utf("ad-copy.csv",["channel,headline,body,cta",...copy.map(x=>[x.channel,x.headline,x.body,x.cta].map(csvCell).join(","))].join("\n"))];
}
function crc32(bytes:Buffer){let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return(c^0xffffffff)>>>0}
const u16=(n:number)=>{const b=Buffer.alloc(2);b.writeUInt16LE(n);return b};
const u32=(n:number)=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b};
export function buildBundleZip(files:BundleFile[]){
 if(!files.length||files.length>25||new Set(files.map(f=>f.name)).size!==files.length||files.some(f=>! /^[a-z0-9][a-z0-9._-]{0,80}$/.test(f.name)||f.name.includes("..")||!f.bytes.length)||files.reduce((n,f)=>n+f.bytes.length,0)>44000000)throw Error("bundle_file_scope");
 const local:Buffer[]=[],central:Buffer[]=[];let offset=0;
 for(const f of files){const name=Buffer.from(f.name),crc=crc32(f.bytes),n=f.bytes.length,entry=Buffer.concat([u32(0x04034b50),u16(20),u16(0),u16(0),u16(0),u16(33),u32(crc),u32(n),u32(n),u16(name.length),u16(0),name,f.bytes]);local.push(entry);central.push(Buffer.concat([u32(0x02014b50),u16(20),u16(20),u16(0),u16(0),u16(0),u16(33),u32(crc),u32(n),u32(n),u16(name.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(offset),name]));offset+=entry.length}
 const dir=Buffer.concat(central),zip=Buffer.concat([...local,dir,u32(0x06054b50),u16(0),u16(0),u16(files.length),u16(files.length),u32(dir.length),u32(offset),u16(0)]);
 if(zip.length<1024||zip.length>45000000)throw Error("bundle_zip_size");
 return zip;
}
