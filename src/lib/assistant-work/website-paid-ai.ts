import {withWebsiteUsage,type WebsiteUsageJournal} from "./website-usage-journal";
import {buildWebsiteCostSummary} from "./website-cost-summary";
import {generateWebsiteArtifact,websitePageManifest,type WebsiteEngineInput} from "../website-engine";
import {generateWebsiteAICopy,prepareWebsiteAICopy,requireCompleteWebsiteCopy,type WebsiteAICopy} from "../studio-agent/website-ai-copy";
import {buildEditableWebsiteFromCopy,prepareEditableWebsiteBrief} from "../studio-agent/website-editable-artifact";
import {paidWebsiteScope} from "../website-paid-scope";
import {buildWebsiteSelfHostedBundle} from "../website-selfhost-bundle";
import {renderPaidWebsiteDesign} from "../website-paid-design";
import {generateSingleOpenAIWebsiteImage,type ImageReceipt} from "../studio-agent/image-provider";
import type {WebsiteHeroMediaInput} from "../website-hero-media";
import type {CostPolicy} from "../studio-agent/cost-policy";
import {websitePremiumImagePlan,generatePremiumWebsiteMedia,websitePageImageCeilingMicroUSD,estimateWebsiteImageReceipt} from "./website-premium-media";
import type {WebsiteMediaJournal} from "./website-media-journal";
const sharp:typeof import("sharp").default=require("sharp");
export const paidWebsitePolicy:CostPolicy={version:"website-paid-v2",model:"gpt-6.1-terra",inputLimit:12000,outputLimit:1200,requestMicroUSD:50000,totalMicroUSD:250000,userRPM:1,systemRPM:2,inputRate:3000000,outputRate:5000000};
const wantsHero=(input:WebsiteEngineInput)=>input.features.some(f=>/^ai hero image$/i.test(f.trim()));
const wantsPageImages=(input:WebsiteEngineInput)=>input.features.some(f=>/^ai page images$/i.test(f.trim()));
export function websitePaidBatches(input:WebsiteEngineInput){
 const manifest=websitePageManifest(input.pages);if(manifest.length>5)throw Error("website_ai_maximum_five_pages");
 const secondary=manifest.slice(1).map(p=>p.title),batches:WebsiteEngineInput[]=[];
 for(let i=0;i<Math.max(1,secondary.length);i+=2)batches.push({...input,pages:[manifest[0].title,...secondary.slice(i,i+2)]});
 return batches;
}
export function preparePaidWebsiteAI(input:WebsiteEngineInput,env:NodeJS.ProcessEnv=process.env,packId="business_website"){
 if(packId==="website_basic_admin"&&env.CRELAVO_WEBSITE_ADMIN_PACKAGE_ENABLED!=="true")throw Error("website_admin_package_not_enabled");
 if(!env.OPENAI_API_KEY?.trim())throw Error("website_ai_provider_unavailable");
 if((wantsHero(input)||wantsPageImages(input))&&env.CRELAVO_WEBSITE_AI_HERO_ENABLED!=="true")throw Error("website_ai_image_not_enabled");
 // Deliberately OFF until worker/reconciliation and real-provider acceptance.
 if(wantsPageImages(input)&&env.CRELAVO_WEBSITE_AI_PAGE_BATCH_ENABLED!=="true")throw Error("website_ai_page_batch_not_enabled");
 const prepared=prepareEditableWebsiteBrief(input,true);
 const textCeiling=websitePaidBatches(input).reduce((sum,b)=>sum+prepareWebsiteAICopy(b,paidWebsitePolicy,true).maxCost,0);
 const pageImages=wantsPageImages(input)?websitePremiumImagePlan(prepared):null;
 const heroCeiling=!pageImages&&wantsHero(input)?websitePageImageCeilingMicroUSD:0;
 const cost=textCeiling+(pageImages?.maximumMicroUSD??heroCeiling);
 if(cost>paidWebsitePolicy.totalMicroUSD)throw Error("website_ai_total_budget_exceeded");
 return {textCeiling,heroCeiling,maximumMicroUSD:cost,pageImageCount:pageImages?.targets.length??0};
}
export async function generatePaidWebsiteArtifact(input:WebsiteEngineInput,id:string,packId="business_website",journal?:WebsiteMediaJournal,env:NodeJS.ProcessEnv=process.env,usageJournal?:WebsiteUsageJournal){
 const budget=preparePaidWebsiteAI(input,env,packId);
 if(wantsPageImages(input)&&!journal)throw Error("website_media_journal_required");
 const batches=websitePaidBatches(input),results=[];
 for(const [index,batch] of batches.entries()){
  const ceiling=prepareWebsiteAICopy(batch,paidWebsitePolicy,true).maxCost;
  const result=await withWebsiteUsage(usageJournal,"text-"+(index+1),ceiling,()=>generateWebsiteAICopy(batch,{enabled:()=>Boolean(env.OPENAI_API_KEY?.trim()),apiKey:env.OPENAI_API_KEY!,policy:paidWebsitePolicy,customer:true}),r=>{if(r.state!=="validated")throw Error("website_ai_output_unconfirmed");return r.receipt;});
  if(result.state!=="validated")throw Error("website_ai_output_unconfirmed");
  requireCompleteWebsiteCopy(batch,result.copy);
  if(wantsPageImages(input)&&result.copy.secondaryPages?.some(p=>(p.additionalSections?.length??0)<1))throw Error("website_premium_page_content_incomplete");
  results.push(result);
 }
 const first=results[0]!,copy:WebsiteAICopy=first.copy,secondary=results.flatMap(r=>r.copy.secondaryPages??[]);
 const artifact=await generateWebsiteArtifact(input,id,{mode:"validated_copy",copy});
 const base=buildEditableWebsiteFromCopy(input,copy,true,secondary),scope=paidWebsiteScope(packId,input.features);
 const design=scope?{...base,industryScope:scope}:base;
 const media:WebsiteHeroMediaInput[]=[];let imageReceipt:ImageReceipt|null=null;let pageMediaEvidence:Awaited<ReturnType<typeof generatePremiumWebsiteMedia>>["receipts"]=[];
 if(wantsPageImages(input)){
  if(design.pages.slice(1).some(p=>p.sections.length<2))throw Error("website_premium_page_content_incomplete");
  const combined:WebsiteMediaJournal=async(slug,action,payload)=>{
   const op="image-"+slug,ceiling=websitePageImageCeilingMicroUSD;
   if(action==="start"){await journal!(slug,action,payload);await usageJournal?.(op,"start",ceiling);}
   else if(action==="validated"){await usageJournal?.(op,"metered",ceiling,payload.receipt as Record<string,unknown>);await journal!(slug,action,payload);}
   else{try{await usageJournal?.(op,"uncertain",ceiling);}finally{await journal!(slug,action,payload);}}
  };
  const batch=await generatePremiumWebsiteMedia(design,env.OPENAI_API_KEY!,input.brief,fetch,combined);
  if(batch.media.length!==budget.pageImageCount||batch.estimatedMicroUSD+results.reduce((n,r)=>n+r.receipt.estimatedMicroUSD,0)>budget.maximumMicroUSD)throw Error("website_ai_page_batch_budget_mismatch");
  media.push(...batch.media);pageMediaEvidence=batch.receipts;imageReceipt=batch.receipts.find(r=>r.pageSlug==="home")?.receipt??null;
 }else if(wantsHero(input)){
  const prompt=("Original professional website hero photograph for "+input.brand+". "+(copy.artDirection?.heroImageBrief??input.style)+". No logos, readable text, celebrities or claims.").slice(0,1200);
  const image=await withWebsiteUsage(usageJournal,"image-home",budget.heroCeiling,()=>generateSingleOpenAIWebsiteImage({prompt,aspect:"16:9"},env.OPENAI_API_KEY!),r=>{if(r.state!=="artifact_validated")throw Error("website_ai_image_unconfirmed");return r.receipt;});
  if(image.state!=="artifact_validated")throw Error("website_ai_image_unconfirmed");
  const imageEstimate=estimateWebsiteImageReceipt(image.receipt);
  if(imageEstimate>budget.heroCeiling||imageEstimate+results.reduce((n,r)=>n+r.receipt.estimatedMicroUSD,0)>budget.maximumMicroUSD)throw Error("website_ai_hero_budget_mismatch");
  const webp=await sharp(image.bytes).resize(1024,576,{fit:"fill"}).webp({quality:70}).toBuffer();
  if(webp.toString("base64").length>180000)throw Error("website_ai_image_size");
  media.push({page_slug:"home",image_data:webp.toString("base64"),alt:input.brand.slice(0,120)+" — website visual",width:1024,height:576,version:1,provenance:"ai_generated_verified"});imageReceipt=image.receipt;
 }
 const websiteCostSummary=buildWebsiteCostSummary(results.map(r=>r.receipt),imageReceipt,pageMediaEvidence,budget.maximumMicroUSD);
 const rendered=renderPaidWebsiteDesign(design,5,media,scope);
 if(wantsPageImages(input)&&media.some(m=>!rendered.files.some(f=>f.path===(m.page_slug==="home"?"index.html":m.page_slug+".html")&&f.content.includes("data:image/webp;base64,"+m.image_data))))throw Error("website_premium_media_not_embedded");
 if(scope)buildWebsiteSelfHostedBundle({design,revision:1,catalog:[],articles:[],heroMedia:media});
 return {...artifact,files:rendered.files,pageManifest:rendered.pageManifest,plan:{...artifact.plan,status:"approved" as const,editableDesign:design,editableDesignHash:rendered.hash,websiteCostSummary,websiteAIReceipt:first.receipt,websiteAIReceipts:results.map(r=>r.receipt),websiteHeroMedia:media,websiteImageReceipt:imageReceipt,websitePageImageReceipts:pageMediaEvidence,websitePageMediaCoverage:wantsPageImages(input)?{required:budget.pageImageCount,delivered:media.length,invoicePending:true}:null,approvedIndustryScope:scope??null},websiteContent:{siteTitle:design.brand,heroTitle:design.pages[0].headline,heroBody:design.pages[0].lead}};
}
