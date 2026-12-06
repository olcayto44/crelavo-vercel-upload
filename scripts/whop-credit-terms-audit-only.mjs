// Audit only. This file cannot create a deployable application or mutate Whop.
const plans=[
 ["pro_monthly","plan_ECfkkMySZHtIZ"],["pro_yearly","plan_A9zegHpbjxAfO"],
 ["business_monthly","plan_DTxjYMeiRPBWz"],["business_yearly","plan_R3OSfDLVHI9zi"],
 ["team_monthly","plan_rkeOQU3gjmujh"],["team_yearly","plan_jSBaM1LgMuaNL"],
 ["ultra_monthly","plan_UtIprGEXNEooK"],["ultra_yearly","plan_apVKry7XkvOky"],
 ["topup_starter","plan_kmGVCrQu90NBV"],["topup_creator","plan_Q0fJdHNnKGPd6"],["topup_business","plan_kkn9PeDilHc1q"]
];
const e=process.env,company="biz_NzUNLBa0iKX4KW";
const money=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=1000000?v:null;
const integer=v=>Number.isSafeInteger(v)&&v>=0&&v<=3660?v:null;
async function main(){
 if(e.VERCEL_ENV!=="production"||e.VERCEL_GIT_COMMIT_REF!=="audit/whop-credit-terms-20261206"||e.WHOP_COMPANY_ID!==company||!e.WHOP_API_KEY){console.log("CREDIT_TERMS_AUDIT configuration_required");return}
 const headers={Authorization:"Bearer "+e.WHOP_API_KEY,Accept:"application/json","Api-Version-Date":"2026-11-25"};
 let verified=0;
 for(let i=0;i<plans.length;i+=4)await Promise.all(plans.slice(i,i+4).map(async([label,id])=>{
  let result={label,state:"unconfirmed"};
  try{
   const r=await fetch("https://api.whop.com/api/v1/variants/"+encodeURIComponent(id),{method:"GET",headers,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000)});
   if(!r.ok){result.httpStatus=r.status;await r.body?.cancel().catch(()=>{});}
   else{
    const p=await r.json(),one=label.startsWith("topup_"),type=p.billing_type??p.plan_type;
    if(p.id===id&&(p.account?.id??p.company?.id)===company&&p.currency==="usd"&&type===(one?"one_time":"renewal")&&money(p.initial_price)!==null&&(one||money(p.renewal_price)!==null)){
     result={label,state:"verified",initial:money(p.initial_price),renewal:money(p.renewal_price),billingPeriod:integer(p.billing_period),trialDays:integer(p.trial_period_days),type,visibility:["visible","hidden","archived","public","private","unlisted"].includes(p.visibility)?p.visibility:null,taxType:["inclusive","exclusive"].includes(p.tax_type)?p.tax_type:null};verified++;
    }
   }
  }catch{}
  console.log("CREDIT_TERMS_AUDIT "+JSON.stringify(result));
 }));
 console.log("CREDIT_TERMS_AUDIT_SUMMARY "+JSON.stringify({verified,total:plans.length,paidRequests:0,creditsChanged:false}));
}
try{await main()}catch{console.log("CREDIT_TERMS_AUDIT unconfirmed")}
finally{console.log("AUDIT_ONLY_STOP: intentional non-deployable build; existing production remains untouched");process.exitCode=1}
