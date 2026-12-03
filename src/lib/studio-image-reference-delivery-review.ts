import {createHash} from "node:crypto";
import {z} from "zod";
import {editReceiptModel} from "./studio-agent/stage-image-edit";
const sharp:typeof import("sharp").default=require("sharp");
const sha=z.string().regex(/^[a-f0-9]{64}$/),uuid=z.string().uuid();
const operation=z.enum(["character_reference","product_reference","remove_background","replace_background","replace_object","erase_object","inpaint","upscale"]);
const maxPixels=16777216,maxBytes=12582912;
const digest=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
// Offline preparation only: retain original geometry and alpha, never silently resize.
export async function prepareFullResolutionReference(source:Buffer,expectedSha:string,mask?:Buffer){
 sha.parse(expectedSha);
 if(source.length<16||source.length>25000000||digest(source)!==expectedSha)throw Error("source_integrity");
 const img=sharp(source,{limitInputPixels:maxPixels,failOn:"warning"}),m=await img.metadata();
 if(!["png","jpeg","webp"].includes(m.format??"")||!m.width||!m.height||m.width>4096||m.height>4096||(m.pages??1)!==1||m.orientation&&m.orientation!==1)throw Error("source_geometry_or_orientation");
 const bytes=await img.png().toBuffer();
 if(bytes.length>maxBytes)throw Error("normalized_source_size");
 let maskBytes:Buffer|undefined;
 if(mask){
  if(mask.length<16||mask.length>maxBytes)throw Error("mask_size");
  const image=sharp(mask,{limitInputPixels:maxPixels,failOn:"warning"}),meta=await image.metadata();
  if(meta.format!=="png"||meta.width!==m.width||meta.height!==m.height||(meta.pages??1)!==1||meta.hasAlpha)throw Error("mask_geometry");
  const data=await image.greyscale().threshold(128).raw().toBuffer();
  if(data.length!==m.width*m.height||!data.includes(0)||!data.includes(255))throw Error("mask_empty_or_full");
  maskBytes=await sharp(data,{raw:{width:m.width,height:m.height,channels:1}}).png().toBuffer();
  if(maskBytes.length>maxBytes)throw Error("mask_size");
 }
 return {bytes,maskBytes,proof:{sourceSha256:expectedSha,preparedSha256:digest(bytes),width:m.width,height:m.height,hasAlpha:!!m.hasAlpha,maskSha256:maskBytes?digest(maskBytes):null},providerCompatible:false as const,dispatchEnabled:false as const};
}
const binding=z.strictObject({owner:uuid,jobId:uuid,quoteHash:sha,stagePlanHash:sha,operation,sourceSha256:sha,width:z.number().int().min(1).max(4096),height:z.number().int().min(1).max(4096),maximumProviderMicroUSD:z.number().int().min(1).max(4000000)});
const receipt=z.object({provider:z.enum(["minimax","stability"]),model:z.string().min(1).max(100),providerRequestId:z.string().regex(/^[A-Za-z0-9_-]{8,160}$/),imageCount:z.literal(1),sha256:sha,width:z.number().int().min(1).max(4096),height:z.number().int().min(1).max(4096),mime:z.literal("image/png"),costState:z.literal("pending_reconciliation")});
const evidence=z.strictObject({owner:uuid,jobId:uuid,quoteHash:sha,stagePlanHash:sha,provider:z.enum(["minimax","stability"]),model:z.string().min(1).max(100),providerRequestId:z.string().regex(/^[A-Za-z0-9_-]{8,160}$/),source:z.enum(["reviewed_provider_invoice","reviewed_provider_usage"]),evidenceRef:z.string().regex(/^[A-Za-z0-9._:-]{8,160}$/),evidenceSha256:sha,currency:z.literal("USD"),actualMicroUSD:z.number().int().min(1).max(100000000)});
export async function reviewReferenceImageDelivery(rawBinding:unknown,rawReceipt:unknown,bytes:Buffer,rawEvidence:unknown){
 const b=binding.parse(rawBinding),r=receipt.parse(rawReceipt);
 const provider=b.operation==="character_reference"?"minimax":"stability",model=b.operation==="character_reference"?"image-01":editReceiptModel(b.operation);
 if(r.provider!==provider||r.model!==model||bytes.length<16||bytes.length>maxBytes||digest(bytes)!==r.sha256)throw Error("artifact_binding");
 const img=sharp(bytes,{limitInputPixels:maxPixels,failOn:"warning"}),m=await img.metadata();
 if(m.format!=="png"||m.width!==r.width||m.height!==r.height||(m.pages??1)!==1)throw Error("artifact_geometry");
 // Fully decode even when metadata looks valid.
 const data=await img.toColourspace("srgb").ensureAlpha().raw().toBuffer();
 if(data.length!==r.width*r.height*4)throw Error("artifact_decode");
 if(b.operation==="remove_background"){let transparent=false,opaque=false;for(let i=3;i<data.length;i+=4){if(data[i]===0)transparent=true;if(data[i]===255)opaque=true;}if(!m.hasAlpha||!transparent||!opaque)throw Error("background_alpha_proof");}
 if(b.operation==="upscale"&&(r.width<=b.width||r.height<=b.height||Math.abs((r.width/r.height)/(b.width/b.height)-1)>.02))throw Error("upscale_geometry");
 const cost=evidence.safeParse(rawEvidence);
 const state=!cost.success?"cost_evidence_required":cost.data.owner!==b.owner||cost.data.jobId!==b.jobId||cost.data.quoteHash!==b.quoteHash||cost.data.stagePlanHash!==b.stagePlanHash||cost.data.provider!==provider||cost.data.model!==model||cost.data.providerRequestId!==r.providerRequestId?"cost_evidence_mismatch":cost.data.actualMicroUSD>b.maximumProviderMicroUSD?"cost_over_budget":"reviewed_evidence_candidate";
 return {state,artifactSha256:r.sha256,providerRequestId:r.providerRequestId,width:r.width,height:r.height,actualMicroUSD:state==="reviewed_evidence_candidate"&&cost.success?cost.data.actualMicroUSD:null,technicalArtifactValid:true,semanticReviewRequired:true,settlementReady:false as const,dispatchEnabled:false as const};
}
