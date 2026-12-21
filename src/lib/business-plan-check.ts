import {businessWhopPlanById,businessWhopPlans,BUSINESS_WHOP_COMPANY_ID} from "./business-whop-plans";
import {creativePackages,creativeBudget} from "./ecommerce-creative-packages";
export async function verifyLivePlan(id:string){
 const k=businessWhopPlanById(id),key=process.env.WHOP_API_KEY;
 if(!k||!key)return false;
 const pack=creativePackages.find(x=>k.startsWith(x.id+"_"))!;
 const annual=k.endsWith("_annual");
 try{
 const res=await fetch("https://api.whop.com/api/v1/plans/"+id,{headers:{Authorization:"Bearer "+key,"Api-Version-Date":"2026-11-25"},redirect:"error",signal:AbortSignal.timeout(6000),next:{revalidate:300}});
 if(!res.ok)return false;
 const p=await res.json();
 return p.id===id&&(p.company?.id??p.company_id)===BUSINESS_WHOP_COMPANY_ID&&(p.product?.id??p.product_id)===businessWhopPlans[k].productId&&p.currency==="usd"&&p.billing_period===(annual?365:30)&&p.initial_price===0&&!p.trial_period_days&&p.renewal_price===creativeBudget(pack,annual?"annual":"monthly").totalUSD;
 }catch{return false}
}