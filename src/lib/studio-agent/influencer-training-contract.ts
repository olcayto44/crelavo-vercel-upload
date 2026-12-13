import {z} from "zod";
export const trainer="fal-ai/flux-lora-portrait-trainer",inference="fal-ai/flux-lora",steps=1000,maxMicroUsd=2400000;
const uuid=z.string().uuid();
export const trainingPlan=z.strictObject({id:uuid,name:z.string().trim().min(1).max(80),imageIds:z.array(uuid).length(10).refine(a=>new Set(a).size===10),confirmTrainingPermission:z.literal(true),confirmExternalProcessing:z.literal(true),subject:z.enum(["original_fictional_adult","self_adult","consenting_adult"])});
export const trainingTrigger=(id:string)=>"crlv"+uuid.parse(id).replace(/-/g,"").slice(0,16);
export function trainerInput(id:string,url:string){
 const u=new URL(url);if(u.origin!=="https://yahegfagwxvixjnybkaw.supabase.co"||!u.pathname.startsWith("/storage/v1/object/sign/studio-private/")||!u.pathname.endsWith("/"+id+"/dataset.zip")||!u.searchParams.get("token")||u.username||u.password||u.hash)throw Error("training_archive_scope");
 return {images_data_url:u.href,steps,trigger_phrase:trainingTrigger(id),enable_safety_checker:true,subject_crop:true,data_archive_format:"zip",multiresolution_training:true};
}
export function checkTrainingPrice(raw:unknown){
 const p=z.strictObject({endpoint_id:z.literal(trainer),unit_price:z.number().positive().max(.024),unit:z.literal("10 steps"),currency:z.literal("USD")}).safeParse(raw);
 return p.success&&Math.ceil(p.data.unit_price*steps/10*1000000)<=maxMicroUsd;
}
export function verifyTrainingWeights(data:Buffer){
 // Safetensors is a non-executable tensor format. Never deserialize pickle.
 if(data.length<1024||data.length>250000000)throw Error("weights_size");
 const headerSize=data.readBigUInt64LE(0);if(headerSize<BigInt(2)||headerSize>BigInt(10000000)||headerSize>BigInt(data.length-8))throw Error("weights_header");
 const header=JSON.parse(data.subarray(8,8+Number(headerSize)).toString("utf8"));
 if(!header||typeof header!=="object"||Array.isArray(header))throw Error("weights_header");
 const payload=data.length-8-Number(headerSize),tensors=Object.entries(header).filter(([k])=>k!=="__metadata__");
 if(tensors.length<2||tensors.length>20000)throw Error("weights_tensors");
 const dtypes:Record<string,number>={F16:2,BF16:2,F32:4,F64:8,I8:1,U8:1,I16:2,U16:2,I32:4,U32:4,I64:8,U64:8,BOOL:1,F8_E4M3:1,F8_E5M2:1};
 const ranges=tensors.map(([k,v])=>{const t=v as {dtype:string;shape:number[];data_offsets:number[]};if(!k||!t||!dtypes[t.dtype]||!Array.isArray(t.shape)||t.shape.length>8||!t.shape.every(x=>Number.isSafeInteger(x)&&x>=0)||!Array.isArray(t.data_offsets)||t.data_offsets.length!==2||!t.data_offsets.every(x=>Number.isSafeInteger(x)&&x>=0)||t.data_offsets[1]>payload||t.data_offsets[1]-t.data_offsets[0]!==t.shape.reduce((a,b)=>a*b,1)*dtypes[t.dtype])throw Error("weights_tensor");return t.data_offsets}).sort((a,b)=>a[0]-b[0]);
 if(ranges[0][0]!==0||ranges[ranges.length-1][1]!==payload||ranges.some((r,i)=>i>0&&r[0]!==ranges[i-1][1]))throw Error("weights_offsets");
 if(!tensors.some(([k])=>/lora[_\.]/i.test(k)))throw Error("weights_not_lora");
 return {tensorCount:tensors.length,byteLength:data.length};
}
