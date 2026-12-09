const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {auditUpscaleCreditEconomics}=load("src/lib/upscale-credit-economics-audit.ts");
const {CREDIT_MAP}=load("src/lib/credits/map.ts");
const result=auditUpscaleCreditEconomics(CREDIT_MAP.map(r=>({plan_id:r.planId,kind:r.kind,credits:r.credits})),{payments:0,fulfilled:0,pending:4,creditCommits:0});
assert.equal(result.issues.length,0);const stale=CREDIT_MAP.map(r=>({plan_id:r.planId,kind:r.kind,credits:r.planId==="plan_DTxjYMeiRPBWz"?9000:r.credits}));assert(auditUpscaleCreditEconomics(stale,{payments:0,fulfilled:0,pending:4,creditCommits:0}).issues.some(x=>x.product==="Business"&&x.billing==="monthly"&&x.catalogueCredits===12000&&x.recordedCredits===9000));
assert(!result.issues.some(x=>x.reason==="checkout_fallback_annual_grant_mismatch"));
assert.equal(result.netCreditFloorMicroUSD,null);assert.equal(result.commercialApproval,false);assert.equal(result.paidDispatch,false);assert(result.blockers.includes("unmatched_payments"));console.log("PASS catalogue mapping differences, annual fallback mismatch and fail-closed net proceeds");
