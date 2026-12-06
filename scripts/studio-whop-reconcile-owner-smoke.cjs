const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
let authCalls=0,providerCalls=0,sideEffects=0;
const owner={id:"11111111-1111-4111-8111-111111111111",email:"owner@example.test",email_confirmed_at:"2026-01-01"};
let user=owner,paymentEmail="owner@example.test";
const db={auth:{getUser:async token=>{authCalls++;return token==="fixture"?{data:{user},error:null}:{data:{user:null},error:{}};}},from:()=>{sideEffects++;throw Error("unexpected profile access");}};
const blocked=()=>{sideEffects++;throw Error("unexpected mutation");};
const {POST}=load("src/app/api/whop/reconcile-payment/route.ts",{
 "@/lib/supabase":{supabaseAdmin:()=>db,bearerTokenFromRequest:r=>r.headers.get("authorization")?.replace(/^Bearer /,"")||""},
 "@/lib/studio-agent/whop-atomic-purchase":{whopAtomicPurchaseEnabled:()=>false,commitVerifiedWhopPurchase:blocked},
 "@/lib/whop-legacy-purchase":{findWhopLegacyPurchase:blocked},
 "@/lib/credit-rollover":{}, "@/lib/whop-payment-state":{...load("src/lib/whop-payment-state.ts"),whopLookupPaymentSucceeded:()=>false},
 "@/lib/whop-reversal-notice":{whopReversalNoticeExists:async()=>false},
 "@/lib/admin-operations":{recordCreditLedger:blocked,recordPaymentFulfillment:blocked},
 "@/lib/data":{}, "@/lib/payment-email":{}, "@/lib/whop":{}, "@/lib/whop-analytics":{recordWhopAnalytics:blocked}
});
(async()=>{
 const original=global.fetch,key=process.env.WHOP_API_KEY,company=process.env.WHOP_COMPANY_ID;process.env.WHOP_API_KEY="synthetic";process.env.WHOP_COMPANY_ID="biz_fixture";
 global.fetch=async()=>{providerCalls++;return Response.json({id:"pay_fixture",account_id:"biz_fixture",variant_id:"plan_fixture",user:{email:paymentEmail},status:"open"});};
 try{
 const run=async token=>{const res=await POST(new Request("https://example.test/api/whop/reconcile-payment",{method:"POST",headers:token?{Authorization:"Bearer "+token}:{},body:JSON.stringify({payment_id:"pay_fixture"})}));return [res.status,(await res.json()).reason];};
 assert.deepEqual(await run(),[401,"authentication_required"]);assert.equal(authCalls,0);
 assert.deepEqual(await run("bad"),[401,"authentication_required"]);assert.equal(providerCalls,0);
 user={...owner,email_confirmed_at:null};assert.deepEqual(await run("fixture"),[403,"verified_email_required"]);assert.equal(providerCalls,0);
 user=owner;paymentEmail="other@example.test";assert.deepEqual(await run("fixture"),[403,"payment_owner_mismatch"]);assert.equal(providerCalls,1);
 paymentEmail="OWNER@example.test";assert.deepEqual(await run("fixture"),[200,"payment_not_succeeded"]);assert.equal(providerCalls,2);
 assert.equal(sideEffects,0);console.log("PASS: anonymous, invalid, unverified and cross-account payment reconciliation blocked; verified owner pending payment no mutations.");
 }finally{global.fetch=original;if(key===undefined)delete process.env.WHOP_API_KEY;else process.env.WHOP_API_KEY=key;if(company===undefined)delete process.env.WHOP_COMPANY_ID;else process.env.WHOP_COMPANY_ID=company;}
})().catch(e=>{console.error(e);process.exitCode=1;});

const {retrieveVerifiedWhopReceipt,verifiedReceiptEmail}=load("src/lib/whop-verified-receipt.ts",{"server-only":{}});
(async()=>{
 const receipt={id:"pay_fixture",account_id:"biz_fixture",variant_id:"plan_fixture",user:{email:"fixture@example.test"},status:"paid"};
 const env={WHOP_API_KEY:"synthetic",WHOP_COMPANY_ID:"biz_fixture"};
 const transport=async(url,opts)=>{assert.equal(url,"https://api.whop.com/api/v1/payments/pay_fixture");assert.equal(opts.method,"GET");assert.equal(opts.redirect,"error");assert.equal(opts.headers["Api-Version-Date"],"2026-11-25");return Response.json(receipt);};
 assert.deepEqual(await retrieveVerifiedWhopReceipt("pay_fixture",transport,env),receipt);
 for(const invalid of [{...receipt,account_id:"biz_other"},{...receipt,id:"pay_other"},{...receipt,variant_id:null},{...receipt,company:{id:"biz_other"}}])await assert.rejects(()=>retrieveVerifiedWhopReceipt("pay_fixture",async()=>Response.json(invalid),env),/identity_unconfirmed/);
 assert.equal(verifiedReceiptEmail(receipt),"fixture@example.test");assert.equal(verifiedReceiptEmail({...receipt,email:"different@example.test"}),"");
 await assert.rejects(()=>retrieveVerifiedWhopReceipt("pay_fixture",async()=>new Response("x".repeat(262145)),env),/too_large/);
 console.log("PASS merchant-bound Whop GET receipt, conflicting identity, bounded response and owner email checks (offline).");
})().catch(e=>{console.error(e);process.exitCode=1;});
