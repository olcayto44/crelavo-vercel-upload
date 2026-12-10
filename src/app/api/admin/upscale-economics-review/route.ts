import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {auditUpscaleCreditEconomics} from "@/lib/upscale-credit-economics-audit";
import {verifiedCreditProceeds,type FulfilledCreditReceipt} from "@/lib/verified-credit-proceeds";
import {rateLimit,clientIpFromRequest,rateLimitResponse} from "@/lib/security";
export const dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
export async function GET(req:Request){
 const auth=await requireAdminPermission(req,"owner");if(!auth.ok)return auth.response;
 const limit=rateLimit({key:"verified-credit-proceeds:"+clientIpFromRequest(req),limit:3,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 try{
 const db=supabaseAdmin();
 const [m,p,f,w,c]=await Promise.all([
  db.from("credit_product_map").select("plan_id,credits,kind").limit(101),
  db.from("payment_transactions").select("id",{count:"exact",head:true}),
  db.from("payment_fulfillments").select("id",{count:"exact",head:true}).eq("status","fulfilled"),
  db.from("payment_fulfillments").select("id",{count:"exact",head:true}).eq("status","pending_user"),
  db.from("studio_whop_credit_commits").select("payment_id",{count:"exact",head:true})
 ]);
 if(m.error||p.error||f.error||w.error||c.error||!m.data||m.data.length>100||[p.count,f.count,w.count,c.count].some(n=>n===null))return reply({ok:false,code:"review_data_unavailable"},503);
 const catalogue=auditUpscaleCreditEconomics(m.data,{payments:p.count!,fulfilled:f.count!,pending:w.count!,creditCommits:c.count!});
 // Only fulfilled credit sales, never pending or preview records. No payment/credit mutations.
 const sample=await db.from("payment_fulfillments").select("whop_payment_id,user_id,plan_id,credits,kind,status").eq("status","fulfilled").eq("kind","credits").gt("credits",0).order("created_at",{ascending:false}).limit(12);
 if(sample.error)return reply({ok:false,code:"review_data_unavailable"},503);
 const candidates=(sample.data??[]) as FulfilledCreditReceipt[];
 const key=process.env.WHOP_API_KEY?.trim();
 const observed:{netMicroUSD:number;grantedCredits:number;netMicroUSDPerCredit:number}[]=[];
 let unverified=0;
 for(let i=0;i<candidates.length;i+=4)await Promise.all(candidates.slice(i,i+4).map(async row=>{
  try{
   if(!key||!row.user_id||!/^pay_[A-Za-z0-9_-]{1,120}$/.test(row.whop_payment_id))throw Error("missing evidence");
   const [commit,refund,account,receipt]=await Promise.all([
    db.from("studio_whop_credit_commits").select("payment_id,user_id,credits").eq("payment_id",row.whop_payment_id).maybeSingle(),
    db.from("studio_whop_refund_commits").select("payment_id",{count:"exact",head:true}).eq("payment_id",row.whop_payment_id),
    db.auth.admin.getUserById(row.user_id),
    fetch("https://api.whop.com/api/v1/payments/"+encodeURIComponent(row.whop_payment_id),{headers:{Authorization:"Bearer "+key,Accept:"application/json"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)})
   ]);
   if(commit.error||refund.error||refund.count===null||account.error||!account.data.user?.email_confirmed_at||!receipt.ok)throw Error("unavailable");
   const result=verifiedCreditProceeds(row,commit.data,refund.count!==0,await receipt.json(),account.data.user.email??"");
   if(!result)throw Error("unverified");
   observed.push(result);
  }catch{unverified++;}
 }));
 const observedMin=observed.length?Math.min(...observed.map(x=>x.netMicroUSDPerCredit)):null;
 // A bounded sample is not complete plan coverage, nor proof of delivery/overhead or net profit.
 return reply({ok:true,...catalogue,receiptReview:{sampleLimit:12,candidates:candidates.length,verified:observed.length,unverified,observedMinMicroUSDPerCredit:observedMin,scope:"fulfilled_credit_sales_only",commercialApproval:false}});
 }catch{return reply({ok:false,code:"review_data_unavailable"},503)}
}
