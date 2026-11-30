import {requireAdminPermission} from "@/lib/admin-guard";
import {readBusinessConfig,businessBudget} from "@/lib/business-sales-config";
import {businessWhopPlan} from "@/lib/business-whop-plans";
import {whopPlanIds} from "@/lib/whop";
import {noStoreJson,rateLimit,rateLimitResponse} from "@/lib/security";
export const dynamic="force-dynamic";
export const maxDuration=30;
export async function POST(request:Request){
 const access=await requireAdminPermission(request,"owner");if(!access.ok)return access.response;
 const limit=rateLimit({key:"business-whop-verify:"+access.context.email,limit:5,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
 const body=await request.json().catch(()=>null);
 if(!body||typeof body!=="object"||!body.plans||typeof body.plans!=="object")return noStoreJson({error:"Invalid mapping."},{status:400});
 const {config}=await readBusinessConfig().catch(()=>({config:null}));if(!config)return noStoreJson({error:"Business prices unavailable."},{status:503});
 const companyId="biz_NzUNLBa0iKX4KW";
 const key=process.env.WHOP_API_KEY?.trim();if(!key)return noStoreJson({error:"WHOP_API_KEY is not configured."},{status:503});
 const existing=new Set(Object.values(whopPlanIds).flatMap(p=>Object.values(p)));
 const targets=config.packages.flatMap(p=>(["monthly","annual"] as const).map(billing=>({key:p.id+"_"+billing,packageId:p.id,billing,expectedUSD:businessBudget(p.price,billing,config.annualDiscount).totalUSD,period:billing==="monthly"?30:365,productId:businessWhopPlan(p.id+"_"+billing)?.productId??""})));
 const ids=targets.map(t=>body.plans[t.key]??"");
 const supplied=ids.filter(id=>id!=="");
 if(supplied.some(id=>typeof id!=="string"||!/^plan_[A-Za-z0-9]{5,100}$/.test(id)||existing.has(id))||new Set(supplied).size!==supplied.length||targets.some((t,i)=>t.key!=="premium_annual"&&!ids[i]))return noStoreJson({error:"Five distinct new plan IDs are required. Premium annual is optional until approved; existing credit plans cannot be reused."},{status:400});
 const rows=await Promise.all(targets.map(async(t,i)=>{
 const planId=ids[i] as string;const issues:string[]=[];
 if(!planId)return {...t,planId,ok:false,issues:["Not configured — provider limit"],productId:"",accountId:""};
 try{
 const r=await fetch("https://api.whop.com/api/v1/variants/"+encodeURIComponent(planId),{headers:{Authorization:"Bearer "+key,"Api-Version-Date":"2026-11-25"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!r.ok)return {...t,planId,ok:false,issues:["Whop HTTP "+r.status],productId:"",accountId:""};
 const p=await r.json();
 if(p.id!==planId)issues.push("Plan ID mismatch");
 if(p.currency!=="usd")issues.push("Currency must be USD");
 if((p.billing_type??p.plan_type)!=="renewal"||p.billing_period!==t.period)issues.push("Billing interval mismatch");
 if(typeof p.renewal_price!=="number"||Math.round(p.renewal_price*100)!==Math.round(t.expectedUSD*100))issues.push("Recurring price mismatch");
 if(p.initial_price!==0)issues.push("Initial fee must be zero");
 if(p.trial_period_days!==0&&p.trial_period_days!==null)issues.push("Trial must be disabled");
 if(p.split_pay_required_payments!=null)issues.push("Installments must be disabled");
 if(p.visibility==="archived"||p.release_method!=="buy_now")issues.push("Plan unavailable");
 if(p.product?.id!==t.productId)issues.push("Expected product ID mismatch");
 if(p.visibility!=="hidden")issues.push("Test plan must be hidden");
 if(p.tax_type!=="exclusive")issues.push("Expected tax-exclusive pricing");
 const accountId=String(p.account?.id??p.company?.id??"");
 if(accountId!==companyId)issues.push("Expected Crelavo company ID mismatch");
 return {...t,planId,ok:issues.length===0,issues,productId:String(p.product?.id??""),accountId};
 }catch{return {...t,planId,ok:false,issues:["Whop request failed"],productId:"",accountId:""}}
 }));
 const active=rows.filter(r=>r.planId);const accounts=new Set(active.map(r=>r.accountId));const productPairs=config.packages.map(p=>active.filter(r=>r.packageId===p.id).map(r=>r.productId));
 const structure=accounts.size===1&&accounts.has(companyId)&&productPairs.every(p=>p[0]&&p.every(x=>x===p[0]))&&new Set(productPairs.map(p=>p[0])).size===3;
 return noStoreJson({verified:structure&&active.every(r=>r.ok),allSixVerified:rows.length===active.length&&structure&&active.every(r=>r.ok),structure,rows,checkoutEnabled:false});
}
