import {createHash} from "node:crypto";
import {z} from "zod";
import sharp from "sharp";
import {verifyProductReferenceBytes} from "./business-product-reference";
import {preparePoyoMagi} from "./model-poyo-task-contract";
const refSchema=z.strictObject({role:z.enum(["product","character"]),mediaId:z.string().uuid(),version:z.number().int().positive(),sha256:z.string().regex(/^[a-f0-9]{64}$/),mime:z.enum(["image/png","image/jpeg","image/webp"]),byteLength:z.number().int().positive().max(10000000)});
export type CreativeReference=z.infer<typeof refSchema>;
export function referenceProductionPlan(raw:unknown){
 const input=z.strictObject({owner:z.string().uuid(),brandId:z.string().uuid(),kind:z.enum(["image","video"]),prompt:z.string().trim().min(10).max(1500),aspect:z.enum(["1:1","16:9","9:16"]),duration:z.number().int().min(5).max(30).optional(),references:z.array(refSchema).min(1).max(2)}).parse(raw);
 if((input.kind==="video")!==(input.duration!==undefined)||new Set(input.references.map(r=>r.role)).size!==input.references.length||new Set(input.references.map(r=>r.mediaId)).size!==input.references.length)throw Error("invalid_reference_plan");
 const references=[...input.references].sort((a,b)=>a.role.localeCompare(b.role));
 const model=input.kind==="video"?"magi-2":"gpt-image-2.6-flare";
 const planHash=createHash("sha256").update(JSON.stringify({version:"business-reference-v1",...input,references,model})).digest("hex");
 return {...input,references,model,planHash,dispatchEnabled:false as const,tariffApproved:false as const};
}
type Plan=ReturnType<typeof referenceProductionPlan>;
export async function prepareReferenceImageEdit(plan:Plan,files:Buffer[]){
 if(plan.kind!=="image"||files.length!==plan.references.length)throw Error("image_reference_count_mismatch");
 const form=new FormData();
 form.set("model","gpt-image-2.6-flare");form.set("prompt",plan.prompt);form.set("n","1");form.set("output_format","png");form.set("quality","medium");form.set("size",plan.aspect==="1:1"?"1024x1024":plan.aspect==="16:9"?"1280x720":"720x1280");
 for(let i=0;i<files.length;i++){
  const ref=plan.references[i],bytes=files[i];
  await verifyProductReferenceBytes(bytes,{expectedSha256:ref.sha256,expectedBytes:ref.byteLength,mime:ref.mime});
  form.append("image[]",new Blob([new Uint8Array(bytes)],{type:ref.mime}),ref.role+"."+({ "image/png":"png","image/jpeg":"jpg","image/webp":"webp"}[ref.mime]));
 }
 return {url:"https://api.openai.com/v1/images/edits",body:form,dispatchEnabled:false as const};
}
// Only verified worker-managed URLs, in exact reference order. No URLs from a client.
export function prepareReferenceVideo(plan:Plan,urls:string[],origin:string){
 if(plan.kind!=="video"||!plan.duration||urls.length!==plan.references.length)throw Error("video_reference_count_mismatch");
 const payload=preparePoyoMagi({mode:"reference",prompt:plan.prompt,duration:plan.duration,ratio:plan.aspect,audio:true,assets:plan.references.map((r,i)=>({kind:"image",url:urls[i],bytes:r.byteLength,mime:r.mime}))},origin);
 return {...payload,dispatchEnabled:false as const};
}
export async function verifyReferenceEditResult(raw:unknown,plan:Plan){
 if(plan.kind!=="image")throw Error("invalid_reference_result");
 const d=z.object({data:z.array(z.object({b64_json:z.string().min(32).max(16777216)})).length(1)}).parse(raw);
 const b64=d.data[0].b64_json;if(!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)||b64.length%4)throw Error("invalid_reference_result");
 const bytes=Buffer.from(b64,"base64");if(bytes.toString("base64")!==b64||bytes.length>12*1024*1024)throw Error("invalid_reference_result");
 const image=sharp(bytes,{limitInputPixels:4194304,failOn:"warning"}),meta=await image.metadata(),[w,h]=plan.aspect==="1:1"?[1024,1024]:plan.aspect==="16:9"?[1280,720]:[720,1280];
 if(meta.format!=="png"||meta.width!==w||meta.height!==h||(meta.pages??1)!==1)throw Error("reference_result_dimensions");
 await image.raw().toBuffer();
 return {bytes,sha256:createHash("sha256").update(bytes).digest("hex"),width:w,height:h,technicalQualityVerified:true as const,brandAccuracyVerified:false as const,settlementVerified:false as const};
}
