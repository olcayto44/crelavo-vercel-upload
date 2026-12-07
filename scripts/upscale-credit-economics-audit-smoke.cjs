const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {auditUpscaleCreditEconomics}=load("src/lib/upscale-credit-economics-audit.ts");
const {CREDIT_MAP}=load("src/lib/credits/map.ts");
const result=auditUpscaleCreditEconomics(CREDIT_MAP.map(r=>({plan_id:r.planId,kind:r.kind,credits:r.credits})),{payments:0,fulfilled:0,pending:4,creditCommits:0});
assert(result.issues.some(x=>x.product==="Business"&&x.billing==="monthly"&&x.catalogueCredits===12000&&x.recordedCredits===9000));
assert(result.issues.some(x=>x.product==="Team"&&x.billing==="yearly"&&x.reason==="checkout_fallback_annual_grant_mismatch"&&x.catalogueCredits===174000&&x.recordedCredits===144000));
assert.equal(result.netCreditFloorMicroUSD,null);assert.equal(result.commercialApproval,false);assert.equal(result.paidDispatch,false);assert(result.blockers.includes("unmatched_payments"));console.log("PASS catalogue mapping differences, annual fallback mismatch and fail-closed net proceeds");
