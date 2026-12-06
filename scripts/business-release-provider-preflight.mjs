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

 // Production-only, merchant-bound historical reconciliation. Read only; aggregate money
 // from actual provider receipts without printing customer identifiers or creating credits.
if(process.env.VERCEL_ENV==="production"&&process.env.VERCEL_GIT_COMMIT_REF==="release/billing-verified-20261206"){
 const company=process.env.WHOP_COMPANY_ID?.trim(),key=process.env.WHOP_API_KEY?.trim();
 const out={state:"configuration_required",paymentApiStatus:null,ledgerRows:0,matchedReceipts:0,successfulNonReversed:0,verifiedOwners:0,positiveNetReceipts:0,verifiedNetUsd:null,refundOrDispute:0,missingProof:0,paidRequests:0,creditsChanged:false};
 if(company==="biz_NzUNLBa0iKX4KW"&&key&&process.env.NEXT_PUBLIC_SUPABASE_URL==="https://yahegfagwxvixjnybkaw.supabase.co"&&process.env.SUPABASE_SERVICE_ROLE_KEY){
  const headers={Authorization:"Bearer "+key,Accept:"application/json","Api-Version-Date":"2026-11-25"};
  const cents=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&Math.abs(v*100-Math.round(v*100))<0.00001&&Number.isSafeInteger(Math.round(v*100))?Math.round(v*100):null;
  const identity=(p,fields,expected)=>{const ids=fields.map(f=>f(p)).filter(x=>x!=null);return ids.length>0&&ids.every(x=>x===expected);};
  async function read(url){const res=await fetch(url,{method:"GET",headers,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)});if(!res.ok){await res.body?.cancel().catch(()=>{});return {status:res.status,data:null};}const reader=res.body?.getReader();if(!reader)throw Error("body");let bytes=0;const chunks=[];try{for(;;){const n=await reader.read();if(n.done)break;bytes+=n.value.length;if(bytes>262144)throw Error("size");chunks.push(n.value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}return {status:res.status,data:JSON.parse(Buffer.concat(chunks).toString("utf8"))};}
  try{
   const url=new URL("https://api.whop.com/api/v1/payments");url.searchParams.set("account_id",company);url.searchParams.set("first","1");
   const page=await read(url);out.paymentApiStatus=page.status;
   if(page.status!==200||!Array.isArray(page.data?.data)||page.data.data.length>1||!page.data.data.every(p=>identity(p,[x=>x.account_id,x=>x.account?.id,x=>x.company?.id],company)))throw Error("merchant_scope");
   const {createClient}=await import("@supabase/supabase-js");const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
   const r=await db.from("payment_fulfillments").select("whop_payment_id,plan_id,user_id,status,credits,kind",{count:"exact"}).in("status",["pending_user","fulfilled"]).limit(20);
   if(r.error||!Array.isArray(r.data)||r.count!==r.data.length)throw Error("ledger_scope");
   out.ledgerRows=r.data.length;let net=0;
   for(const row of r.data){
    if(!/^pay_[A-Za-z0-9_-]{3,156}$/.test(row.whop_payment_id)||!/^plan_[A-Za-z0-9_-]{3,156}$/.test(row.plan_id)){out.missingProof++;continue;}
    const response=await read(new URL("https://api.whop.com/api/v1/payments/"+encodeURIComponent(row.whop_payment_id))),p=response.data;
    if(response.status!==200||!p||p.id!==row.whop_payment_id||!identity(p,[x=>x.account_id,x=>x.account?.id,x=>x.company?.id],company)||!identity(p,[x=>x.variant_id,x=>x.variant?.id,x=>x.plan_id,x=>x.plan?.id],row.plan_id)){out.missingProof++;continue;}
    out.matchedReceipts++;
    const reversal=cents(p.refunded_amount)>0||["refunded","partially_refunded","auto_refunded","disputed","chargeback","refund_pending"].includes(String(p.substatus))||!!p.dispute_alerted_at||!!p.refunded_at||p.disputes?.length>0||p.refunds?.length>0;
    if(reversal){out.refundOrDispute++;continue;}
    if(p.status!=="paid"||p.substatus!=="succeeded"||p.currency!=="usd"||cents(p.refunded_amount)!==0||cents(p.subtotal)===null||cents(p.total)===null||cents(p.total)<cents(p.subtotal)){out.missingProof++;continue;}
    out.successfulNonReversed++;
    if(row.user_id&&typeof p.user?.email==="string"){const a=await db.auth.admin.getUserById(row.user_id);if(!a.error&&a.data.user?.email_confirmed_at&&a.data.user.email?.trim().toLowerCase()===p.user.email.trim().toLowerCase())out.verifiedOwners++;}
    // Only count settled fulfilled receipts with exactly matched verified account ownership.
    if(row.status!=="fulfilled"||!row.user_id||!Number.isSafeInteger(row.credits)||row.credits<=0)continue;
    const a=await db.auth.admin.getUserById(row.user_id);if(a.error||!a.data.user?.email_confirmed_at||a.data.user.email?.trim().toLowerCase()!==String(p.user?.email??"").trim().toLowerCase())continue;
    const feeNet=cents(p.amount_after_fees);if(feeNet===null||feeNet<=0||feeNet>cents(p.total))continue;
    net+=feeNet;out.positiveNetReceipts++;
   }
   out.verifiedNetUsd=out.positiveNetReceipts?net/100:null;out.state="read_completed";
  }catch{out.state="read_unconfirmed";}
 }
 console.log("BILLING REVENUE RECONCILIATION "+JSON.stringify(out));
}

// Read-only launch readiness: no new provider job, no wallet mutation.
if(process.env.VERCEL_ENV==="production"&&process.env.VERCEL_GIT_COMMIT_REF==="release/billing-verified-20261206"){
 const out={poyoConfigured:!!process.env.POYO_API_KEY?.trim(),poyoHttp:null,poyoMinimum64Credits:false,ffmpegAvailable:false,runwayConfigured:!!(process.env.RUNWAY_API_KEY?.trim()||process.env.RUNWAYML_API_SECRET?.trim()),minimaxConfigured:!!(process.env.MINIMAX_API_KEY?.trim()||process.env.MINIMAX_KEY?.trim()),falConfigured:!!(process.env.FAL_KEY?.trim()||process.env.FAL_API_KEY?.trim()),customerDispatch:process.env.CRELAVO_VIDEO_CUSTOMER_DISPATCH_ENABLED==="1",customerPublic:process.env.CRELAVO_VIDEO_CUSTOMER_PUBLIC_ENABLED==="1",atomicApproval:process.env.CRELAVO_ATOMIC_LEGACY_CREATE_ENABLED==="true"&&process.env.CRELAVO_ATOMIC_LEGACY_START_ENABLED==="true",atomicWhop:process.env.STUDIO_WHOP_ATOMIC_PURCHASE_ENABLED==="true",whopRefund:process.env.STUDIO_WHOP_REFUND_ENABLED==="true",paidRequests:0};
 try{const fs=await import("node:fs"),bin=(await import("ffmpeg-static")).default;out.ffmpegAvailable=typeof bin==="string"&&fs.existsSync(bin);}catch{}
 if(out.poyoConfigured){try{const res=await fetch("https://api.poyo.ai/api/user/balance",{method:"GET",headers:{Authorization:"Bearer "+process.env.POYO_API_KEY.trim(),Accept:"application/json"},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)});out.poyoHttp=res.status;if(res.ok){const body=await res.json();out.poyoMinimum64Credits=body.code===200&&typeof body.data?.credits_amount==="number"&&body.data.credits_amount>=64;}else await res.body?.cancel().catch(()=>{});}catch{}}
 console.log("COMMERCIAL MODEL READINESS "+JSON.stringify(out));
}
