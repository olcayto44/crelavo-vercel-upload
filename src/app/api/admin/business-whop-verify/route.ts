import {requireAdminPermission} from "@/lib/admin-guard";
import {readBusinessConfig,businessBudget} from "@/lib/business-sales-config";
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
 const key=process.env.WHOP_API_KEY?.trim();if(!key)return noStoreJson({error:"WHOP_API_KEY is not configured."},{status:503});
 const existing=new Set(Object.values(whopPlanIds).flatMap(p=>Object.values(p)));
 const targets=config.packages.flatMap(p=>(["monthly","annual"] as const).map(billing=>({key:p.id+"_"+billing,packageId:p.id,billing,expectedUSD:businessBudget(p.price,billing,config.annualDiscount).totalUSD,period:billing==="monthly"?30:365})));
 const ids=targets.map(t=>body.plans[t.key]);
 if(ids.some(id=>typeof id!=="string"||!/^plan_[A-Za-z0-9]{5,100}$/.test(id)||existing.has(id))||new Set(ids).size!==6)return noStoreJson({error:"Six distinct new plan IDs are required; existing credit plan IDs cannot be reused."},{status:400});
 const rows=await Promise.all(targets.map(async(t,i)=>{
 const planId=ids[i] as string;const issues:string[]=[];
 try{
 const r=await fetch("https://api.whop.com/api/v1/variants/"+encodeURIComponent(planId),{headers:{Authorization:"Bearer "+key},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!r.ok)return {...t,planId,ok:false,issues:["Whop HTTP "+r.status],productId:"",accountId:""};
 const p=await r.json();
 if(p.id!==planId)issues.push("Plan ID mismatch");
 if(p.currency!=="usd")issues.push("Currency must be USD");
 if(p.billing_type!=="renewal"||p.billing_period!==t.period)issues.push("Billing interval mismatch");
 if(typeof p.renewal_price!=="number"||Math.round(p.renewal_price*100)!==Math.round(t.expectedUSD*100))issues.push("Recurring price mismatch");
 if(p.initial_price!==0)issues.push("Initial fee must be zero");
 if(p.trial_period_days!==0&&p.trial_period_days!==null)issues.push("Trial must be disabled");
 if(p.split_pay_required_payments!=null)issues.push("Installments must be disabled");
 if(p.visibility==="archived"||p.release_method!=="buy_now")issues.push("Plan unavailable");
 if(!p.product?.id||!p.account?.id)issues.push("Product/account not verified");
 return {...t,planId,ok:issues.length===0,issues,productId:String(p.product?.id??""),accountId:String(p.account?.id??"")};
 }catch{return {...t,planId,ok:false,issues:["Whop request failed"],productId:"",accountId:""}}
 }));
 const accounts=new Set(rows.map(r=>r.accountId));const productPairs=config.packages.map(p=>rows.filter(r=>r.packageId===p.id).map(r=>r.productId));
 const structure=accounts.size===1&&!accounts.has("")&&productPairs.every(p=>p[0]&&p[0]===p[1])&&new Set(productPairs.map(p=>p[0])).size===3;
 return noStoreJson({verified:structure&&rows.every(r=>r.ok),structure,rows,checkoutEnabled:false});
}
