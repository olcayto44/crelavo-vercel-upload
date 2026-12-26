import {reviewSpaceImages} from "@/lib/space-design-review.server";
import {spaceDesignPrompt,spaceDesignViewPrompt} from "@/lib/space-design-prompt";
import {spaceMarkets,marketDesignPrompt} from "@/lib/space-design-markets";
import {isSpaceSelection} from "@/lib/space-design-options";
import {levels} from "@/lib/staging-levels";
import {publicProviderRates,estimateImageUsage} from "@/lib/provider-public-rates";
import {spacePilotEvidence,pilotEvidenceHeaders} from "@/lib/space-design-pilot-evidence";
import {requireAdminPermission} from "@/lib/admin-guard";
import {optionalProviderEnv} from "@/lib/providers/env";
import {rateLimit} from "@/lib/security";
const sharp:typeof import("sharp").default=require("sharp");
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=180;
const reply=(status:number)=>Response.json({available:status===200},{status,headers:{"Cache-Control":"private,no-store"}});
async function authorized(req:Request){
 if(process.env.VERCEL_ENV!=="production"||new URL(req.url).origin!=="https://www.crelavo.com")return false;
 const a=await requireAdminPermission(req,"owner");
 return a.ok&&a.context.source==="env-session"&&!!optionalProviderEnv("openai")
}
export async function GET(req:Request){return reply(await authorized(req)?200:403)}
export async function POST(req:Request){
 if(req.headers.get("origin")!=="https://www.crelavo.com"||req.headers.get("x-stage-confirm")!=="one-paid-edit"||!await authorized(req))return reply(403);
 const size=Number(req.headers.get("content-length"));
 if(!Number.isSafeInteger(size)||size<1||size>4000000||!(req.headers.get("content-type")==="image/jpeg"||req.headers.get("content-type")?.startsWith("multipart/form-data;")))return reply(413);
 const p=new URL(req.url).searchParams;
 const level=levels.find(v=>v.id===p.get("level"));if(!level)return reply(400);
 const property=p.get("property")||"",room=p.get("room")||"",style=p.get("style")||"";
 if(!isSpaceSelection(property,room,style))return reply(400);
 const market=p.get("market")||"",regionalStyle=p.get("regionalStyle")||"";
 if(market&&!spaceMarkets.some(v=>v.id===market))return reply(400);
 const regional=marketDesignPrompt(market,regionalStyle);
 if(regionalStyle&&!regional)return reply(400);
 const keep=req.headers.get("x-space-keep")||"",replace=req.headers.get("x-space-replace")||"",brandColors=req.headers.get("x-space-colors")||"";
 if(keep.length>3600||replace.length>3600||brandColors.length>40)return reply(400);
 let preferences;try{preferences={keep:decodeURIComponent(keep),replace:decodeURIComponent(replace),brandColors};}catch{return reply(400)}
 if(preferences.keep.length>300||preferences.replace.length>300|| (brandColors&&!/^#[0-9a-f]{6}(,#[0-9a-f]{6}){0,4}$/i.test(brandColors)))return reply(400);
 if(!rateLimit({key:"owner-staging",limit:3,windowMs:60000}).allowed)return reply(429);
 let imageCost:number|null=null,reviewCost:number|null=null,geometryApproved:boolean|null=null,providerStarted=false;
 function evidence(){return spacePilotEvidence(imageCost,reviewCost,geometryApproved)}
 function pilotReply(status:number){return Response.json({available:false},{status,headers:{"Cache-Control":"private,no-store",...pilotEvidenceHeaders(evidence())}})}
 try{
  const multipart=req.headers.get("content-type")?.startsWith("multipart/form-data;");
  const payload= multipart?await req.formData():null;
  const original=payload?.get("original");
  if(payload&&(!(original instanceof Blob)||original.size>2500000))return reply(422);
  const view=payload?.get("designView");
  if(view!=null&&(!(view instanceof Blob)||view.size>450000))return reply(422);
  const refs=payload?.getAll("reference")||[];
  if(refs.length>3||refs.some(v=>!(v instanceof Blob)||v.size>450000))return reply(422);
  const raw=Buffer.from(original instanceof Blob?await original.arrayBuffer():await req.arrayBuffer());
  const photo=sharp(raw,{limitInputPixels:4000000}),m=await photo.metadata();
  if(m.format!=="jpeg"||!m.width||!m.height||m.width/m.height<0.5||m.width/m.height>2)return reply(422);
  const ratio=m.width/m.height,w=ratio>1.22?1536:1024,h=ratio<0.82?1536:1024;
  const k=Math.min(w/m.width,h/m.height),width=Math.round(k*m.width),height=Math.round(k*m.height);
  const input=await photo.resize(w,h,{fit:"contain",background:"#888888"}).png().toBuffer();
  const form=new FormData();
  form.append("image[]",new Blob([new Uint8Array(input)],{type:"image/png"}),"room.png");
  for(const [i,ref] of (view instanceof Blob?[view,...refs]:refs).entries()){
   if(!(ref instanceof Blob))return reply(422);
   const image=sharp(Buffer.from(await ref.arrayBuffer()),{limitInputPixels:4000000});
   const meta=await image.metadata();
   if(!["jpeg","png","webp"].includes(meta.format||""))return reply(422);
   const normalized=await image.resize({width:768,height:768,fit:"inside",withoutEnlargement:true}).png().toBuffer();
   form.append("image[]",new Blob([new Uint8Array(normalized)],{type:"image/png"}),"reference-"+i+".png");
  }
  form.set("model",publicProviderRates.image.model);form.set("quality","medium");form.set("output_format","png");form.set("size",w+"x"+h);
  form.set("prompt",spaceDesignPrompt(property,room,style,level.brief,preferences)+" "+regional+(view instanceof Blob?" "+spaceDesignViewPrompt():refs.length?" First image is the original space. Subsequent images are movable furnishing references only. Preserve the first image architecture; do not copy reference backgrounds or text.":""));
  providerStarted=true;
  const r=await fetch("https://api.openai.com/v1/images/edits",{method:"POST",headers:{Authorization:"Bearer "+optionalProviderEnv("openai")},body:form,signal:AbortSignal.timeout(100000),redirect:"error"});
  if(!r.ok)return pilotReply(502);
  const response=await r.json();
  imageCost=estimateImageUsage(response.usage)?.estimatedMicroUsd??null;
  const b=response.data?.[0]?.b64_json;
  if(typeof b!=="string"||b.length>32000000)return pilotReply(502);
  const output=sharp(Buffer.from(b,"base64"),{limitInputPixels:2000000}),meta=await output.metadata();
  if(meta.width!==w||meta.height!==h)return pilotReply(502);
  // Only a permanently watermarked preview leaves this owner-test endpoint.
  // Clean commercial output must use a separate settled-credit delivery path.
  const clean=await output.extract({left:Math.floor((w-width)/2),top:Math.floor((h-height)/2),width,height}).png().toBuffer();
  const quality=await reviewSpaceImages(raw,clean);
  reviewCost=quality.costEstimate?.estimatedMicroUsd??null;
  geometryApproved=quality.approved;
  if(!quality.approved)return pilotReply(422);
  const preview=await sharp(clean).resize({width:480,height:480,fit:"inside",withoutEnlargement:true}).png().toBuffer();
  const pm=await sharp(preview).metadata(),pw=pm.width!,ph=pm.height!;
  const marks=Array.from({length:5},(_,i)=>'<text x="50%" y="'+(15+i*19)+'%" text-anchor="middle" fill="white" stroke="#333" stroke-width="0.7" font-size="'+Math.max(12,Math.floor(pw/17))+'" font-weight="bold" opacity="0.72">CRELAVO PREVIEW</text>').join("");
  const overlay=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+pw+'" height="'+ph+'">'+marks+'</svg>');
  const jpg=await sharp(preview).composite([{input:overlay}]).jpeg({quality:75}).toBuffer();
  return new Response(new Uint8Array(jpg),{headers:{"Content-Type":"image/jpeg","Cache-Control":"private,no-store",...pilotEvidenceHeaders(evidence())}});
 }catch{return providerStarted?pilotReply(502):reply(502)}
}