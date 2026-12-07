const assert=require("node:assert/strict"),fs=require("node:fs"),{load}=require("./studio-agent-test-loader.cjs");
const {creditsForBilling}=load("src/lib/credit-rollover.ts"),{findPaymentProduct}=load("src/lib/data.ts");
assert.equal(creditsForBilling(findPaymentProduct("team"),"yearly"),174000);assert.equal(creditsForBilling(findPaymentProduct("business"),"monthly"),12000);
for(const p of ["src/app/api/whop/reconcile-payment/route.ts","src/app/api/webhooks/whop/route.ts"]){const c=fs.readFileSync(p,"utf8");assert(c.includes("return creditsForBilling(product, billing)"));}
const c=fs.readFileSync("src/app/api/whop/reconcile-payment/route.ts","utf8"),start=c.indexOf("export async function POST");
assert(c.indexOf("auth.getUser(token)",start)>start);assert(c.indexOf("auth.getUser(token)",start)<c.indexOf("retrieveWhopPayment(requestedPaymentId)",start));assert(c.indexOf("payment_owner_mismatch",start)<c.indexOf("recordWhopAnalytics",start));assert(c.indexOf("verifiedWhopPurchase(payment,resolvedPaymentId)",start)<c.indexOf("const activation = await addCredits",start));assert(c.includes("profile.id !== input.ownerId"));
const ui=fs.readFileSync("src/components/WhopPaymentReconcileStatus.tsx","utf8");assert(ui.includes('Authorization:"Bearer "+data.session.access_token'));console.log("PASS shared annual grants and checkout ownership checks; offline only");

require("./whop-atomic-commit-v2-smoke.cjs");
