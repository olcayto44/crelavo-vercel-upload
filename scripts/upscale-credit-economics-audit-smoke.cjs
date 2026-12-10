const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {auditUpscaleCreditEconomics}=load("src/lib/upscale-credit-economics-audit.ts");
const {CREDIT_MAP}=load("src/lib/credits/map.ts");
const result=auditUpscaleCreditEconomics(CREDIT_MAP.map(r=>({plan_id:r.planId,kind:r.kind,credits:r.credits})),{payments:0,fulfilled:0,pending:4,creditCommits:0});
assert.equal(result.issues.length,0);const stale=CREDIT_MAP.map(r=>({plan_id:r.planId,kind:r.kind,credits:r.planId==="plan_DTxjYMeiRPBWz"?9000:r.credits}));assert(auditUpscaleCreditEconomics(stale,{payments:0,fulfilled:0,pending:4,creditCommits:0}).issues.some(x=>x.product==="Business"&&x.billing==="monthly"&&x.catalogueCredits===12000&&x.recordedCredits===9000));
assert(!result.issues.some(x=>x.reason==="checkout_fallback_annual_grant_mismatch"));
assert.equal(result.netCreditFloorMicroUSD,null);assert.equal(result.commercialApproval,false);assert.equal(result.paidDispatch,false);assert(result.blockers.includes("unmatched_payments"));console.log("PASS catalogue mapping differences, annual fallback mismatch and fail-closed net proceeds");

const {verifiedCreditProceeds}=load("src/lib/verified-credit-proceeds.ts");const row={whop_payment_id:"pay_fixture123",user_id:"fixture-owner",plan_id:"plan_fixture123",credits:1000,kind:"credits",status:"fulfilled"},commit={payment_id:row.whop_payment_id,user_id:row.user_id,credits:1000},now=Date.parse("2026-12-10T12:00:00Z"),receipt={id:row.whop_payment_id,status:"paid",substatus:"succeeded",paid_at:"2026-12-10T11:00:00Z",usd_total:10,amount_after_fees:{currency:"usd",amount:"9.25"},plan:{id:row.plan_id},user:{email:"fixture@example.test"}};
assert.deepEqual(verifiedCreditProceeds(row,commit,false,receipt,"fixture@example.test",now),{netMicroUSD:9250000,grantedCredits:1000,netMicroUSDPerCredit:9250});
for(const r of [{...row,status:"pending_user"},{...row,kind:"skipped_preview"},{...row,credits:999}])assert.equal(verifiedCreditProceeds(r,commit,false,receipt,"fixture@example.test",now),null);
assert.equal(verifiedCreditProceeds(row,commit,true,receipt,"fixture@example.test",now),null);
assert.equal(verifiedCreditProceeds(row,null,false,receipt,"fixture@example.test",now),null);
assert.equal(verifiedCreditProceeds(row,{...commit,user_id:"different"},false,receipt,"fixture@example.test",now),null);
for(const p of [{...receipt,amount_after_fees:null},{...receipt,plan_id:"plan_different"},{...receipt,refunded_at:receipt.paid_at},{...receipt,customer_email:"other@example.test"},{...receipt,id:"pay_different"}])assert.equal(verifiedCreditProceeds(row,commit,false,p,"fixture@example.test",now),null);
assert.equal(verifiedCreditProceeds(row,commit,false,receipt,"another@example.test",now),null);
const apiSource=require("node:fs").readFileSync("src/app/api/admin/upscale-economics-review/route.ts","utf8");assert(apiSource.includes('requireAdminPermission(req,"owner")')&&apiSource.includes('.eq("status","fulfilled").eq("kind","credits")')&&apiSource.includes(".limit(12)")&&apiSource.includes("commercialApproval:false")&&!apiSource.includes(".insert(")&&!apiSource.includes(".update(")&&!apiSource.includes(".rpc("));console.log("PASS fulfilled-only net proceeds evidence, exact grant/owner/plan, refunds, no commercial release or financial writes");
