const fs=require("node:fs"),assert=require("node:assert/strict");
const admin=fs.readFileSync("src/app/api/admin/credits/route.ts","utf8"),whop=fs.readFileSync("src/app/api/webhooks/whop/route.ts","utf8"),sql=fs.readFileSync("docs/sql/admin-credit-membership-fence.sql","utf8");
assert(admin.includes('rpc("studio_admin_adjust_credits"')&&!admin.includes('.from("credit_balances")'));
assert(whop.includes('rpc("studio_whop_expire_subscription_credits"')&&!whop.includes("clearSubscriptionCreditBuckets"));
assert(sql.includes("for update")&&sql.includes("w.balance-w.reserved")&&sql.includes("active_reservation_review")&&sql.includes("w.billing_cycle_ends_at is distinct from s.current_period_end_at"));
console.log("PASS manual wallet and membership expiration fences");
