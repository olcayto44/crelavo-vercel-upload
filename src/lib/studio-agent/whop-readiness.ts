// Read-only merchant connectivity probe. Never returns customer records or asserts net revenue.
import {z} from "zod";
const envelope=z.object({data:z.array(z.object({company:z.object({id:z.string()}),id:z.string().regex(/^pay_[A-Za-z0-9_-]+$/),amount_after_fees:z.number().finite().nullable().optional()})).max(1),page_info:z.object({has_next_page:z.boolean()})});
export async function whopPaymentReadiness(env:Record<string,string|undefined>=process.env,send:typeof fetch=fetch){
 const base={paidRequests:0,creditsChanged:false,netRevenueVerified:false} as const;
 if(env.VERCEL_ENV!=="production"||env.STUDIO_AGENT_ISOLATED_PREVIEW==="true"||env.NEXT_PUBLIC_SUPABASE_URL!=="https://yahegfagwxvixjnybkaw.supabase.co")return {...base,state:"environment_disabled" as const};
 const key=env.WHOP_API_KEY?.trim(),company=env.WHOP_COMPANY_ID?.trim();
 if(!key||!company||!/^biz_[A-Za-z0-9_-]{3,156}$/.test(company))return {...base,state:"configuration_required" as const};
 try{
  const url=new URL("https://api.whop.com/api/v1/payments");url.searchParams.set("company_id",company);url.searchParams.set("first","1");url.searchParams.set("order","created_at");url.searchParams.set("direction","desc");
  const res=await send(url,{method:"GET",headers:{Authorization:"Bearer "+key,Accept:"application/json"},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)});
  if(!res.ok){await res.body?.cancel().catch(()=>{});return {...base,state:"read_unconfirmed" as const,httpStatus:res.status};}
  const reader=res.body?.getReader();if(!reader)throw Error("missing_body");let size=0;const chunks:Uint8Array[]=[];
  try{for(;;){const next=await reader.read();if(next.done)break;size+=next.value.length;if(size>262144)throw Error("body_limit");chunks.push(next.value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  const result=envelope.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
  if(!result.success||result.data.data.some(p=>p.company.id!==company))return {...base,state:"read_unconfirmed" as const,httpStatus:res.status};
  return {...base,state:"verified_read" as const,httpStatus:res.status,paymentRecordPresent:result.data.data.length===1,feeFieldPresent:typeof result.data.data[0]?.amount_after_fees==="number"};
 }catch{return {...base,state:"read_unconfirmed" as const};}
}
