// Read-only Fal connectivity check, no inference calls or tariff activation.
import {z} from "zod";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const models=["fal-ai/bytedance-upscaler/upscale/video","bria/video/background-removal","fal-ai/void-video-inpainting","fal-ai/elevenlabs/speech-to-text/scribe-v2"] as const;
const price=z.object({endpoint_id:z.string(),unit_price:z.number().finite().nonnegative(),unit:z.string().min(1).max(80),currency:z.literal("USD")});
async function readJson(response:Response){
 if(!response.ok)throw Error("FAL_READ_HTTP_"+response.status);
 if(!response.body)throw Error("FAL_READ_EMPTY");
 const reader=response.body.getReader(),parts:Uint8Array[]=[];let n=0;
 try{for(;;){const part=await reader.read();if(part.done)break;n+=part.value.byteLength;if(n>500000)throw Error("FAL_READ_LIMIT");parts.push(part.value);}}
 finally{await reader.cancel().catch(()=>{});}
 return JSON.parse(Buffer.concat(parts,n).toString("utf8")) as unknown;
}
export async function preflightFalVideoEdit(apiKey:string,billingKey:string,send:typeof fetch=fetch,env=process.env){
 if(env.VERCEL_ENV==="production"||env.SUPABASE_URL!==origin||env.STUDIO_FAL_READ_PREFLIGHT_ENABLED!=="1")throw Error("ISOLATED_PREFLIGHT_REQUIRED");
 if(!apiKey.trim()||!billingKey.trim())throw Error("FAL_KEYS_REQUIRED");
 const options=(key:string)=>({method:"GET",redirect:"error" as const,signal:AbortSignal.timeout(15000),headers:{Authorization:"Key "+key}});
 const prices=[];
 for(const model of models){
  const url=new URL("https://api.fal.ai/v1/models/pricing");url.searchParams.set("endpoint_id",model);
  const body=z.object({prices:z.array(price).length(1),has_more:z.boolean(),next_cursor:z.string().nullable()}).parse(await readJson(await send(url,options(apiKey))));
  if(body.has_more||body.next_cursor||body.prices[0].endpoint_id!==model||body.prices[0].unit_price<=0)throw Error("FAL_PRICE_REVIEW_REQUIRED");
  prices.push(body.prices[0]);
 }
 // Use a reserved synthetic ID, never read a customer's production request.
 const billing=new URL("https://api.fal.ai/v1/models/billing-events");
 billing.searchParams.set("request_id","00000000-0000-4000-8000-000000000000");
 billing.searchParams.set("endpoint_id",models[0]);billing.searchParams.set("start",new Date(Date.now()-3600000).toISOString());billing.searchParams.set("end",new Date().toISOString());billing.searchParams.set("limit","1");
 const receipt=z.object({billing_events:z.array(z.unknown()).length(0),has_more:z.literal(false),next_cursor:z.null()}).parse(await readJson(await send(billing,options(billingKey))));
 return {pricingRead:true,billingRead:receipt.has_more===false,prices,productionVerified:false,accountRateVerified:false,tariffsActivated:false,paidRequests:0};
}
