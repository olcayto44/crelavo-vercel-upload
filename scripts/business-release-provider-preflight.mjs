// Read-only provider configuration verification; never logs response bodies or credentials.
if(process.env.VERCEL_ENV==="production"){
 const plans=[["starter_monthly","plan_bJ3pFDg6K49hY","prod_BrcoF5zNkFCrC",9900,30],["starter_annual","plan_26ATQkVSUlenu","prod_BrcoF5zNkFCrC",95040,365],["growth_monthly","plan_gtHrUr81qwIy2","prod_7dR0U8CthYwDg",19900,30],["growth_annual","plan_me0Rc49BWjCim","prod_7dR0U8CthYwDg",191040,365],["premium_monthly","plan_YegZdmjoyZN1v","prod_YYfWWkuq4Yb2W",34900,30],["premium_annual","plan_3Dnq4mZwKxMqP","prod_YYfWWkuq4Yb2W",250000,365]];
 const key=process.env.WHOP_API_KEY?.trim();
 if(!key)console.log("BUSINESS RELEASE: Whop key unavailable; checkout remains closed.");
 else{const rows=await Promise.all(plans.map(async ([label,id,product,price,days])=>{try{const r=await fetch("https://api.whop.com/api/v1/variants/"+encodeURIComponent(id),{headers:{Authorization:"Bearer "+key,"Api-Version-Date":"2026-11-25"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});if(!r.ok)return [label,"HTTP "+r.status];const p=await r.json();const issues=[];if(p.id!==id||p.product?.id!==product||String(p.account?.id??p.company?.id??"")!=="biz_NzUNLBa0iKX4KW")issues.push("identity");if(p.currency!=="usd"||(p.billing_type??p.plan_type)!=="renewal"||p.billing_period!==days||typeof p.renewal_price!=="number"||Math.round(p.renewal_price*100)!==price||p.initial_price!==0)issues.push("pricing");if((p.trial_period_days!==0&&p.trial_period_days!==null)||p.split_pay_required_payments!=null||p.visibility!=="hidden"||p.release_method!=="buy_now"||p.tax_type!=="exclusive")issues.push("settings");return [label,issues.length?issues.join(","):"verified"];}catch{return [label,"request_unconfirmed"];}}));for(const [label,status] of rows)console.log("BUSINESS RELEASE PLAN "+label+": "+status);console.log("BUSINESS RELEASE WHOP: "+rows.filter(r=>r[1]==="verified").length+"/6 read-only plans verified.");}
 console.log("BUSINESS RELEASE WEBHOOK: "+(process.env.WHOP_WEBHOOK_SECRET?.trim()?"secret configured; signature delivery still needs verification":"secret missing"));
 const mail=process.env.RESEND_API_KEY?.trim();if(!mail)console.log("BUSINESS RELEASE EMAIL: key unavailable");else{try{const r=await fetch("https://api.resend.com/domains",{headers:{Authorization:"Bearer "+mail},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000)});if(!r.ok)console.log("BUSINESS RELEASE EMAIL: domain lookup HTTP "+r.status+"; real sending unverified");else{const d=await r.json();const domain=(process.env.SUPPORT_FROM_EMAIL||"support@crelavo.com").match(/@([a-zA-Z0-9.-]+)/)?.[1]?.toLowerCase();const ok=Array.isArray(d.data)&&d.data.some(x=>typeof x.name==="string"&&(domain===x.name.toLowerCase()||domain?.endsWith("."+x.name.toLowerCase()))&&x.status==="verified");console.log("BUSINESS RELEASE EMAIL: "+(ok?"sender domain verified; actual sending unverified":"sender domain not verified"));}}catch{console.log("BUSINESS RELEASE EMAIL: request unconfirmed");}}
 console.log("BUSINESS RELEASE: read-only verification only; no payment, membership activation or email sent.");
}

if(process.env.VERCEL_ENV==="production"){
 const id=process.env.CRELAVO_BUSINESS_ADDON_PRODUCT_ID, key=process.env.WHOP_API_KEY?.trim();
 if(id==="prod_i5yjwjHEh7ZSw"&&key){
 try{const r=await fetch("https://api.whop.com/api/v1/products/"+encodeURIComponent(id),{headers:{Authorization:"Bearer "+key,Accept:"application/json","Api-Version-Date":"2026-11-25"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!r.ok)console.log("BUSINESS EXTRA PRODUCT: lookup HTTP "+r.status);
 else{const p=await r.json();const identity=p.id===id&&p.title==="Crelavo Extra Creative Services"&&(p.company?.id??p.account?.id) === "biz_NzUNLBa0iKX4KW";console.log("BUSINESS EXTRA PRODUCT: "+JSON.stringify({identityVerified:identity,hidden:p.visibility==="hidden",globalAffiliateDisabled:p.global_affiliate_status==="disabled",memberAffiliateDisabled:p.member_affiliate_status==="disabled"}));}
 }catch{console.log("BUSINESS EXTRA PRODUCT: lookup unconfirmed");}
 }
 console.log("BUSINESS EXTRA PRODUCT: separate one-time plans still required; no charge or product creation attempted.");
}

if(process.env.VERCEL_ENV==="production"&&process.env.VERCEL_GIT_COMMIT_REF==="release/business-managed-20261205"){
 const company="biz_NzUNLBa0iKX4KW",key=process.env.WHOP_API_KEY?.trim();
 const required=["payment.succeeded","payment.failed","membership.activated","membership.deactivated","refund.created","dispute.created"];
 const acceptedEndpoints=["https://www.crelavo.com/api/webhooks/whop","https://crelavo.com/api/webhooks/whop"];
 const headers={Authorization:"Bearer "+key,Accept:"application/json","Content-Type":"application/json","Api-Version-Date":"2026-11-25"};
 if(key){
 try{
 let hooks=[],cursor="";
 for(let i=0;i<10;i++){
 const q=new URLSearchParams({company_id:company,first:"50",...(cursor?{after:cursor}:{})});
 const r=await fetch("https://api.whop.com/api/v1/webhooks?"+q,{headers,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!r.ok){console.log("BUSINESS WEBHOOK LIST: HTTP "+r.status);break;}
 const p=await r.json();if(!Array.isArray(p.data)||typeof p.page_info?.has_next_page!=="boolean"){console.log("BUSINESS WEBHOOK LIST: unexpected response");break;}hooks.push(...p.data);
 if(!p.page_info.has_next_page){
 const match=hooks.filter(h=>acceptedEndpoints.includes(h.url??h.destination_url));
 if(match.length!==1){console.log("BUSINESS WEBHOOK LIST: matched "+match.length+" endpoints");break;}
 const h=match[0],events=Array.isArray(h.events)?h.events.filter(x=>typeof x==="string"&&/^[a-z_]+\.[a-z_]+$/.test(x)):[],missing=required.filter(x=>!events.includes(x));
 console.log("BUSINESS WEBHOOK LIST: "+JSON.stringify({ok:true,enabled:h.enabled===true,events,missing,apiVersion:String(h.api_version??"unknown").slice(0,20)}));
 // Test only an explicitly harmless nonpayment event and only once via durable claim.
 const safeEvent="product.updated";
 if(h.enabled===true&&missing.length===0&&/^hook_[a-zA-Z0-9_-]+$/.test(h.id)&&process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")==="https://yahegfagwxvixjnybkaw.supabase.co"&&process.env.SUPABASE_SERVICE_ROLE_KEY){
 const {createClient}=await import("@supabase/supabase-js");
 const db=createClient("https://yahegfagwxvixjnybkaw.supabase.co",process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const claim=await db.from("business_release_provider_acceptance").update({state:"claimed",claimed_at:new Date().toISOString()}).eq("purpose","webhook_test").eq("state","pending").gt("expires_at",new Date().toISOString()).select("purpose").maybeSingle();
 if(!claim.error&&claim.data){
 let evidence={ok:false,reason:"transport_unconfirmed"};
 try{const t=await fetch("https://api.whop.com/api/v1/webhooks/"+encodeURIComponent(h.id)+"/test",{method:"POST",headers,body:JSON.stringify({event:safeEvent}),redirect:"error",signal:AbortSignal.timeout(15000)});const p=await t.json().catch(()=>({}));const deliveryStatus=Number(p.status??p.status_code??p.response_status??p.response?.status);evidence={ok:t.ok&&p.success===true&&deliveryStatus>=200&&deliveryStatus<300,requestStatus:t.status,deliveryStatus:Number.isFinite(deliveryStatus)?deliveryStatus:null,testEvent:safeEvent,providerSuccess:p.success===true,responseKeys:Object.keys(p).filter(k=>/^[a-z_]{1,40}$/.test(k)).slice(0,12)};}catch{}
 await db.from("business_release_provider_acceptance").update({state:evidence.ok?"completed":"review",completed_at:new Date().toISOString(),result:evidence}).eq("purpose","webhook_test").eq("state","claimed");
 console.log("BUSINESS WEBHOOK TEST: "+JSON.stringify(evidence));
 }
 }else console.log("BUSINESS WEBHOOK TEST: safe event test prerequisites missing; no payment test sent");
 break;
 }
 const next=p.page_info.end_cursor;if(typeof next!=="string"||!next||next===cursor)break;cursor=next;
 }
 }catch{console.log("BUSINESS WEBHOOK LIST: transport unconfirmed");}
 }
}

if(process.env.VERCEL_ENV==="production"&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://yahegfagwxvixjnybkaw.supabase.co"&&process.env.SUPABASE_SERVICE_ROLE_KEY){
 try{
 const {createClient}=await import("@supabase/supabase-js");const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const email=process.env.ADMIN_EMAIL?.trim().toLowerCase();
 let ownerVerified=false;
 if(email){const p=await db.from("profiles").select("id").eq("email",email).limit(2);if(!p.error&&p.data?.length===1){const u=await db.auth.admin.getUserById(p.data[0].id);ownerVerified=!u.error&&!!u.data.user?.email_confirmed_at&&u.data.user.email?.trim().toLowerCase()===email;}}
 const key=process.env.WHOP_API_KEY?.trim();let checkoutReadStatus=null;
 if(key){const r=await fetch("https://api.whop.com/api/v1/variants/plan_bJ3pFDg6K49hY",{headers:{Authorization:"Bearer "+key,"Api-Version-Date":"2026-11-25"},redirect:"error",signal:AbortSignal.timeout(10000)});checkoutReadStatus=r.status;}
 console.log("BUSINESS OWNER PILOT: "+JSON.stringify({ownerVerified,hostedPlanReadStatus:checkoutReadStatus,privateGate:process.env.CRELAVO_BUSINESS_OWNER_CHECKOUT_LIVE==="1",billingGate:process.env.CRELAVO_BUSINESS_MANAGED_BILLING_LIVE==="1",publicGate:process.env.CRELAVO_BUSINESS_PUBLIC_SALES_LIVE==="1",starterOnly:process.env.CRELAVO_BUSINESS_CHECKOUT_APPROVED_PLAN_ID==="plan_bJ3pFDg6K49hY"}));
 }catch{console.log("BUSINESS OWNER PILOT: preflight unconfirmed");}
}

// Production build payment-access evidence: bounded merchant-scoped GET, no mutation.
if(process.env.VERCEL_ENV==="production"){
 const company=process.env.WHOP_COMPANY_ID?.trim(),key=process.env.WHOP_API_KEY?.trim();
 const report={state:"configuration_required",paymentPresent:null,feeFieldPresent:null,paidRequests:0,creditsChanged:false};
 if(company==="biz_NzUNLBa0iKX4KW"&&key){
  try{
   const u=new URL("https://api.whop.com/api/v1/payments");
   u.searchParams.set("account_id",company);u.searchParams.set("first","1");
   const r=await fetch(u,{method:"GET",headers:{Authorization:"Bearer "+key,Accept:"application/json","Api-Version-Date":"2026-11-25"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
   report.state="read_unconfirmed";report.httpStatus=r.status;
   if(r.ok){
    const reader=r.body?.getReader();if(!reader)throw Error("missing_body");
    let size=0;const chunks=[];
    try{for(;;){const next=await reader.read();if(next.done)break;size+=next.value.length;if(size>262144)throw Error("size");chunks.push(next.value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
    const p=JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if(Array.isArray(p.data)&&p.data.length<=1&&typeof p.page_info?.has_next_page==="boolean"&&p.data.every(x=>{const ids=[x.account_id,x.account?.id,x.company?.id].filter(v=>v!=null);return ids.length>0&&ids.every(v=>v===company)&&typeof x.id==="string"&&/^pay_[A-Za-z0-9_-]+$/.test(x.id)})){
     report.state="verified_read";report.paymentPresent=p.data.length===1;report.feeFieldPresent=typeof p.data[0]?.amount_after_fees==="number"&&Number.isFinite(p.data[0].amount_after_fees);
    }
   }else await r.body?.cancel().catch(()=>{});
  }catch{report.state="read_unconfirmed";}
 }
 console.log("CENTRAL WHOP PAYMENT READ "+JSON.stringify(report));
}

// Merchant-scoped credit checkout terms: prices only, never customer data or changes.
// Read the same known plan IDs as checkout, using the versioned variant contract verified above.
if(process.env.VERCEL_ENV==="production"){
 const company=process.env.WHOP_COMPANY_ID?.trim(),key=process.env.WHOP_API_KEY?.trim();
 const plans=[["pro_monthly","plan_ECfkkMySZHtIZ",29,29,5,5],["pro_yearly","plan_A9zegHpbjxAfO",290,290,5,5],["business_monthly","plan_DTxjYMeiRPBWz",59,59,10,10],["business_yearly","plan_R3OSfDLVHI9zi",590,590,10,10],["team_monthly","plan_rkeOQU3gjmujh",130,130,20,20],["team_yearly","plan_jSBaM1LgMuaNL",1300,1300,20,20],["ultra_monthly","plan_UtIprGEXNEooK",199,199,15,15],["ultra_yearly","plan_apVKry7XkvOky",1990,1990,15,15],["topup_creator","plan_Q0fJdHNnKGPd6",25,25,25,25],["topup_business","plan_kkn9PeDilHc1q",60,60,60,60],["topup_starter","plan_kmGVCrQu90NBV",10,10,10,10]];
 if(company==="biz_NzUNLBa0iKX4KW"&&key){
  for(let i=0;i<plans.length;i+=3)await Promise.all(plans.slice(i,i+3).map(async([label,id,display,backend,displayInitial,backendInitial])=>{
   const report={label,state:"read_unconfirmed"};
   try{
    const r=await fetch("https://api.whop.com/api/v1/variants/"+encodeURIComponent(id),{headers:{Authorization:"Bearer "+key,Accept:"application/json","Api-Version-Date":"2026-11-25"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
    if(!r.ok){report.httpStatus=r.status;await r.body?.cancel().catch(()=>{});}
    else{
     const p=await r.json();
     const one=label.startsWith("topup_"),type=p.billing_type??p.plan_type;
     const price=one?p.initial_price:p.renewal_price,initial=p.initial_price;
     const valid=typeof price==="number"&&Number.isFinite(price)&&price>=0&&typeof initial==="number"&&Number.isFinite(initial)&&initial>=0;
     if(p.id===id&&(p.company?.id??p.account?.id)===company&&p.currency==="usd"&&type===(one?"one_time":"renewal")&&valid){
      Object.assign(report,{state:"verified_read",price,initial,trialDays:typeof p.trial_period_days==="number"?p.trial_period_days:null,publicPriceMatches:price===display,backendPriceMatches:price===backend,publicInitialMatches:initial===displayInitial,backendInitialMatches:initial===backendInitial});
     }
    }
   }catch{}
   console.log("CENTRAL WHOP CREDIT PLAN "+JSON.stringify(report));
  }));
 }
 console.log("CENTRAL WHOP CREDIT PLANS: read-only audit; credit quantities require separate catalogue reconciliation; no checkout or payment created.");
}
