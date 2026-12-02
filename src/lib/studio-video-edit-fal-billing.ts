import {createHash} from "node:crypto";
import {z} from "zod";
const model="fal-ai/bytedance-upscaler/upscale/video";
const event=z.object({request_id:z.string(),endpoint_id:z.string(),timestamp:z.string(),cost_total:z.number().nonnegative(),cost_estimate_nano_usd:z.number().int().nonnegative(),quantity:z.number().nonnegative().nullable(),unit:z.string().nullable()});
const page=z.object({billing_events:z.array(event).max(100),has_more:z.boolean(),next_cursor:z.string().nullable()});
export async function readVideoEditBillingReceipt(taskId:string,createdAt:string,key:string,send:typeof fetch=fetch,env=process.env){
 if(env.VERCEL_ENV==="production"||env.SUPABASE_URL!=="https://bwzxdxqgrgbsvndinmrv.supabase.co"||env.STUDIO_VIDEO_EDIT_BILLING_TEST_ENABLED!=="1"||!key.trim())throw Error("edit_billing_disabled");
 z.string().uuid().parse(taskId);
 const start=Date.parse(createdAt);
 if(!Number.isFinite(start)||start>Date.now()+60000||Date.now()-start>7*86400000)throw Error("edit_billing_window_invalid");
 const url=new URL("https://api.fal.ai/v1/models/billing-events");
 url.searchParams.set("request_id",taskId);url.searchParams.set("endpoint_id",model);
 url.searchParams.set("start",new Date(start-300000).toISOString());url.searchParams.set("end",new Date().toISOString());url.searchParams.set("limit","100");
 const response=await send(url,{method:"GET",redirect:"error",signal:AbortSignal.timeout(20000),headers:{Authorization:"Key "+key}});
 if(!response.ok)throw Error("edit_billing_unavailable");
 const data=page.parse(await response.json());
 if(data.has_more||data.next_cursor)throw Error("edit_billing_review_required");
 // Absence is not evidence that the provider charged zero.
 if(!data.billing_events.length)return {state:"pending" as const};
 if(data.billing_events.length!==1)throw Error("edit_billing_multiple_records_review");
 const row=data.billing_events[0];
 const when=Date.parse(row.timestamp);
 if(row.request_id!==taskId||row.endpoint_id!==model||!Number.isFinite(when)||when<start-300000||when>Date.now()+60000||!Number.isSafeInteger(row.cost_estimate_nano_usd)||Math.abs(row.cost_total*1e9-row.cost_estimate_nano_usd)>1)throw Error("edit_billing_mismatch");
 const evidenceHash=createHash("sha256").update(JSON.stringify(row)).digest("hex");
 return {state:"receipt" as const,taskId,actualMicroUSD:Math.ceil(row.cost_estimate_nano_usd/1000),evidence:"fal-billing-event:"+evidenceHash,unit:row.unit,quantity:row.quantity};
}
