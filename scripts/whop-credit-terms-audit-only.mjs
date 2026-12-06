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

// Read-only actual payment and ledger audit. Never print customer IDs or payment payloads.
async function paymentAudit(){
 const report={state:"unconfirmed",pendingRows:0,providerFound:0,providerPaid:0,fullPrice:0,matchedVerifiedOwner:0,feeFieldPresent:0,fulfilled:0,creditsChanged:false,paidRequests:0};
 if(e.VERCEL_ENV!=="production"||e.VERCEL_GIT_COMMIT_REF!=="audit/whop-credit-terms-20261206"||e.WHOP_COMPANY_ID!==company||!e.WHOP_API_KEY||e.NEXT_PUBLIC_SUPABASE_URL!=="https://yahegfagwxvixjnybkaw.supabase.co"||!e.SUPABASE_SERVICE_ROLE_KEY)return console.log("PAYMENT_AUDIT "+JSON.stringify({...report,state:"configuration_required"}));
 try{
 const {createClient}=await import("@supabase/supabase-js");
 const db=createClient(e.NEXT_PUBLIC_SUPABASE_URL,e.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:rows,error,count}=await db.from("payment_fulfillments").select("whop_payment_id,plan_id,status,kind,user_id",{count:"exact"}).in("status",["pending_user","fulfilled"]).limit(20);
 if(error||!Array.isArray(rows)||count!==rows.length)throw Error("ledger_scope");
 const headers={Authorization:"Bearer "+e.WHOP_API_KEY,Accept:"application/json","Api-Version-Date":"2026-11-25"};
 const u=new URL("https://api.whop.com/api/v1/payments");u.searchParams.set("account_id",company);u.searchParams.set("first","1");
 const list=await fetch(u,{headers,redirect:"error",signal:AbortSignal.timeout(8000),cache:"no-store"});
 report.listStatus=list.status;const page=await list.json().catch(()=>null);
 const safeError=p=>{const a=p?.error??{};const token=v=>typeof v==="string"&&/^[a-zA-Z0-9_]{1,80}$/.test(v)?v:null;return {code:token(a.code),type:token(a.type),param:token(a.param),mentionsPermission:typeof a.message==="string"&&/permission|scope|access denied/i.test(a.message),mentionsVersion:typeof a.message==="string"&&/version/i.test(a.message),mentionsAccount:typeof a.message==="string"&&/account|company/i.test(a.message)};};
 if(!list.ok)report.listError=safeError(page);
 // Compare the documented stable contract with the versioned variant contract.
 if(!list.ok){
  const stableHeaders={Authorization:"Bearer "+e.WHOP_API_KEY,Accept:"application/json"};
  const v=new URL("https://api.whop.com/api/v1/payments");v.searchParams.set("account_id",company);v.searchParams.set("first","1");v.searchParams.set("order","created_at");v.searchParams.set("direction","desc");
  const sr=await fetch(v,{headers:stableHeaders,redirect:"error",signal:AbortSignal.timeout(8000),cache:"no-store"});
  const sp=await sr.json().catch(()=>null);report.stableListStatus=sr.status;report.stableListVerified=sr.ok&&Array.isArray(sp?.data)&&sp.data.length<=1&&sp.data.every(x=>(x.account?.id??x.company?.id)===company);
  report.stableListHasRecord=report.stableListVerified?sp.data.length===1:null;if(!sr.ok)report.stableListError=safeError(sp);
 }
 report.listVerified=list.ok&&Array.isArray(page?.data)&&page.data.length<=1&&page.data.every(x=>{const ids=[x.account?.id,x.company?.id,x.account_id,x.company_id].filter(v=>v!=null);return ids.length>0&&ids.every(v=>v===company);});
 report.listHasRecord=report.listVerified?page.data.length===1:null;
 const shape=(p)=>({merchantAccount:p?.account?.id===company,merchantCompany:p?.company?.id===company,merchantAccountId:p?.account_id===company,merchantCompanyId:p?.company_id===company,merchantLedger:p?.ledger_account?.account?.id===company,merchantFields:["account","account_id","company","company_id","ledger_account"].filter(k=>Object.hasOwn(p??{},k)),paymentFields:["id","variant","plan","variant_id","plan_id","status","substatus","currency","subtotal","total","amount_after_fees","net_amount","refunded_amount","refunds","disputes","promo_code","user","customer","billing_reason"].filter(k=>Object.hasOwn(p??{},k))});
 report.listShape={data:Array.isArray(page?.data),items:Array.isArray(page?.items),payments:Array.isArray(page?.payments),dataCount:Array.isArray(page?.data)?page.data.length:null,itemsCount:Array.isArray(page?.items)?page.items.length:null,paymentsCount:Array.isArray(page?.payments)?page.payments.length:null,hasPageInfo:!!page?.page_info,first:shape(page?.data?.[0]??page?.items?.[0]??page?.payments?.[0])};
 report.receiptShape=[];

 const expected=new Map([["plan_ECfkkMySZHtIZ",29],["plan_A9zegHpbjxAfO",290],["plan_DTxjYMeiRPBWz",59],["plan_R3OSfDLVHI9zi",590],["plan_rkeOQU3gjmujh",130],["plan_jSBaM1LgMuaNL",1300],["plan_UtIprGEXNEooK",199],["plan_apVKry7XkvOky",1990],["plan_kmGVCrQu90NBV",10],["plan_Q0fJdHNnKGPd6",25],["plan_kkn9PeDilHc1q",60],["plan_ujLQgM3kEg0dg",9.99],["plan_fiabRYr6uWY43",99]]);
 report.pendingRows=rows.filter(x=>x.status==="pending_user").length;report.fulfilled=rows.filter(x=>x.status==="fulfilled").length;
 for(const row of rows){
  if(!/^pay_[A-Za-z0-9_-]{3,156}$/.test(row.whop_payment_id))continue;
  const r=await fetch("https://api.whop.com/api/v1/payments/"+encodeURIComponent(row.whop_payment_id),{headers,redirect:"error",signal:AbortSignal.timeout(8000),cache:"no-store"});
  if(!r.ok){const failure=await r.json().catch(()=>null);report.receiptErrors??=[];report.receiptErrors.push({status:r.status,...safeError(failure)});continue;}
  const p=await r.json();const pid=p.variant?.id??p.plan?.id??p.variant_id??p.plan_id;
  report.receiptShape.push({idMatch:p.id===row.whop_payment_id,variantMatch:pid===row.plan_id,...shape(p),paid:p.status==="paid",currencyUSD:p.currency==="usd",fullPrice:expected.get(pid)===p.subtotal});
  if(p.id!==row.whop_payment_id||(p.account?.id??p.company?.id??p.account_id??p.company_id)!==company||pid!==row.plan_id)continue;
  report.providerFound++;
  const valid=p.status==="paid"&&(!p.substatus||p.substatus==="succeeded")&&p.currency==="usd"&&p.refunded_amount===0&&Array.isArray(p.disputes)&&!p.disputes.length&&Array.isArray(p.refunds)&&!p.refunds.length&&p.promo_code===null;
  if(!valid)continue;
  report.providerPaid++;
  if(typeof p.amount_after_fees==="number"&&Number.isFinite(p.amount_after_fees))report.feeFieldPresent++;
  if(expected.get(pid)!==p.subtotal||typeof p.total!=="number"||p.total<p.subtotal)continue;
  report.fullPrice++;
  const email=typeof p.user?.email==="string"?p.user.email.trim().toLowerCase():"";
  if(!email)continue;
  const q=await db.from("profiles").select("id").eq("email",email).limit(2);
  if(q.error||q.data?.length!==1)continue;
  const auth=await db.auth.admin.getUserById(q.data[0].id);
  if(!auth.error&&auth.data.user?.email_confirmed_at&&auth.data.user.email?.trim().toLowerCase()===email&&(!row.user_id||row.user_id===q.data[0].id))report.matchedVerifiedOwner++;
 }
 report.state="read_completed";
 }catch{report.state="read_unconfirmed";}
 console.log("PAYMENT_AUDIT "+JSON.stringify(report));
}

try{await main();await paymentAudit()}catch{console.log("CREDIT_TERMS_AUDIT unconfirmed")}
finally{console.log("AUDIT_ONLY_STOP: intentional non-deployable build; existing production remains untouched");process.exitCode=1}
