import {createHash} from "node:crypto";
import {z} from "zod";
const sharp:typeof import("sharp").default=require("sharp");
const hash=(b:Buffer)=>createHash("sha256").update(b).digest("hex"),sha=z.string().regex(/^[a-f0-9]{64}$/);
const input=z.strictObject({operation:z.enum(["erase_object","inpaint"]),prompt:z.string().trim().max(1000),sourceSha256:sha,maskSha256:sha,width:z.number().int().min(64).max(4096),height:z.number().int().min(64).max(4096)}).superRefine((v,c)=>{if(v.operation==="inpaint"?v.prompt.length<3:!!v.prompt)c.addIssue({code:"custom",message:"invalid_prompt"});});
// Conservative isolated preflight limits, NOT a claim about the provider's full supported range.
export async function prepareExactMaskedStabilityForm(raw:unknown,source:Buffer,mask:Buffer){
 const v=input.parse(raw);
 if(v.width*v.height>4194304||source.length<16||source.length>12582912||mask.length<16||mask.length>12582912||hash(source)!==v.sourceSha256||hash(mask)!==v.maskSha256)throw Error("masked_input_bounds_or_hash");
 const s=sharp(source,{limitInputPixels:4194304,failOn:"warning"}),m=sharp(mask,{limitInputPixels:4194304,failOn:"warning"});
 const [sm,mm]=await Promise.all([s.metadata(),m.metadata()]);
 if([sm,mm].some(x=>x.format!=="png"||x.width!==v.width||x.height!==v.height||(x.pages??1)!==1)||mm.hasAlpha)throw Error("masked_input_geometry");
 await s.raw().toBuffer();
 const pixels=await m.greyscale().raw().toBuffer();
 if(pixels.length!==v.width*v.height||pixels.some(x=>x!==0&&x!==255)||!pixels.includes(0)||!pixels.includes(255))throw Error("mask_binary_required");
 const form=new FormData();
 form.set("image",new Blob([new Uint8Array(source)],{type:"image/png"}),"source.png");
 form.set("mask",new Blob([new Uint8Array(mask)],{type:"image/png"}),"mask.png");
 form.set("output_format","png");
 form.set("grow_mask","0");
 if(v.operation==="inpaint")form.set("prompt",v.prompt);
 return {form,url:"https://api.stability.ai/v2beta/stable-image/edit/"+(v.operation==="erase_object"?"erase":"inpaint"),model:v.operation==="erase_object"?"edit/erase":"edit/inpaint",sourceSha256:v.sourceSha256,maskSha256:v.maskSha256,width:v.width,height:v.height,publishedEstimateMicroUSD:50000,actualCostVerified:false as const,dispatchEnabled:false as const};
}
