// Read-only merchant connectivity probe. Never returns customer records or asserts net revenue.
import {z} from "zod";
import {whopPlanIdForProduct} from "../whop";
const companyId=z.string().regex(/^biz_[A-Za-z0-9_-]{3,156}$/);
const merchant=z.object({id:companyId});
const envelope=z.object({data:z.array(z.object({account:merchant.nullable().optional(),company:merchant.nullable().optional(),account_id:companyId.nullable().optional(),id:z.string().regex(/^pay_[A-Za-z0-9_-]+$/),amount_after_fees:z.number().finite().nullable().optional()})).max(1),page_info:z.object({has_next_page:z.boolean()})});
const plan=z.object({id:z.string(),company:z.object({id:companyId})});
async function readJson(url:URL,key:string,send:typeof fetch){
 const res=await send(url,{method:"GET",headers:{Authorization:"Bearer "+key,Accept:"application/json"},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)});
 if(!res.ok){await res.body?.cancel().catch(()=>{});return {status:res.status,data:null};}
 const reader=res.body?.getReader();if(!reader)throw Error("missing_body");let size=0;const chunks:Uint8Array[]=[];
 try{for(;;){const next=await reader.read();if(next.done)break;size+=next.value.length;if(size>262144)throw Error("body_limit");chunks.push(next.value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 return {status:res.status,data:JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown};
}
export async function whopPaymentReadiness(env:Record<string,string|undefined>=process.env,send:typeof fetch=fetch){
 const base={paidRequests:0,creditsChanged:false,netRevenueVerified:false} as const;
 if(env.VERCEL_ENV!=="production"||env.STUDIO_AGENT_ISOLATED_PREVIEW==="true"||env.NEXT_PUBLIC_SUPABASE_URL!=="https://yahegfagwxvixjnybkaw.supabase.co")return {...base,state:"environment_disabled" as const};
 const key=env.WHOP_API_KEY?.trim(),configured=env.WHOP_COMPANY_ID?.trim();
 if(!key||configured&&!companyId.safeParse(configured).success)return {...base,state:"configuration_required" as const};
 try{
  let company=configured;
  // If not configured, resolve only the company shared by two exact existing Crelavo credit plans.
  // No unscoped payment listing, guessed identifier or arbitrary company selection.
  if(!company){
   const ids=[whopPlanIdForProduct("pro","monthly"),whopPlanIdForProduct("topup_creator","one_time")];
   if(ids.some(id=>!/^plan_[A-Za-z0-9_-]{3,156}$/.test(id))||new Set(ids).size!==2)return {...base,state:"configuration_required" as const};
   const results=await Promise.all(ids.map(id=>readJson(new URL("https://api.whop.com/api/v1/plans/"+encodeURIComponent(id)),key,send)));
   const plans=results.map(r=>plan.safeParse(r.data));
   if(!plans[0].success||!plans[1].success||plans[0].data.id!==ids[0]||plans[1].data.id!==ids[1]||plans[0].data.company.id!==plans[1].data.company.id)return {...base,state:"read_unconfirmed" as const};
   company=plans[0].data.company.id;
  }
  const url=new URL("https://api.whop.com/api/v1/payments");url.searchParams.set("account_id",company);url.searchParams.set("first","1");url.searchParams.set("order","created_at");url.searchParams.set("direction","desc");
  const response=await readJson(url,key,send);
  const result=envelope.safeParse(response.data);
  if(!result.success||result.data.data.some(p=>{const ids=[p.account?.id,p.company?.id,p.account_id].filter(v=>v!=null);return !ids.length||ids.some(v=>v!==company);}))return {...base,state:"read_unconfirmed" as const,httpStatus:response.status};
  return {...base,state:"verified_read" as const,httpStatus:response.status,paymentRecordPresent:result.data.data.length===1,feeFieldPresent:typeof result.data.data[0]?.amount_after_fees==="number",companyScope:configured?"configured" as const:"matched_plans" as const};
 }catch{return {...base,state:"read_unconfirmed" as const};}
}
