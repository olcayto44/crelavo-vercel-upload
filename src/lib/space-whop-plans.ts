// Owner-confirmed catalogue. This registry is not authorization to start checkout.
import {spaceSubscriptionQuote} from "./space-design-credit-packs";
import {BUSINESS_WHOP_COMPANY_ID} from "./business-whop-plans";
export const spaceWhopPlans={
 starter_monthly:{pack:"starter",billing:"monthly",planId:"plan_PAr3Yz7nATKEt",productId:"prod_op9yfuGevb5BV"},
 starter_annual:{pack:"starter",billing:"annual",planId:"plan_peD4N1UQ7RmVa",productId:"prod_op9yfuGevb5BV"},
 professional_monthly:{pack:"professional",billing:"monthly",planId:"plan_y7vYdMfDfBhBM",productId:"prod_IdLlfW4OV51sh"},
 professional_annual:{pack:"professional",billing:"annual",planId:"plan_SLe1ao3Q5pwdc",productId:"prod_IdLlfW4OV51sh"},
 business_monthly:{pack:"business",billing:"monthly",planId:"plan_NCeOF2UDGxCB5",productId:"prod_aMUbSeywdLDus"},
 business_annual:{pack:"business",billing:"annual",planId:"plan_K31GT883msa3P",productId:"prod_aMUbSeywdLDus"}
} as const;
export type SpaceWhopPlan=typeof spaceWhopPlans[keyof typeof spaceWhopPlans];
export function spaceWhopPlanById(id:unknown){return Object.values(spaceWhopPlans).find(p=>p.planId===id)}
export function isSpaceWhopProduct(id:unknown){return Object.values(spaceWhopPlans).some(p=>p.productId===id)}
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
export function inspectSpaceWhopVariant(raw:unknown,plan:SpaceWhopPlan){
 const p=obj(raw),quote=spaceSubscriptionQuote(plan.pack,plan.billing),annual=plan.billing==="annual";
 const owners=[obj(p.account).id,obj(p.company).id,p.account_id,p.company_id].filter(x=>x!=null);
 const products=[obj(p.product).id,p.product_id].filter(x=>x!=null);
 const due=obj(p.initial_price_due),metadata=obj(p.metadata);
 const money=(v:unknown,cents:number)=>typeof v==="number"&&Number.isFinite(v)&&Math.abs(v*100-cents)<0.000001;
 const billTypes=[p.billing_type,p.plan_type].filter(x=>x!=null);
 return {
  identity:p.id===plan.planId&&owners.length>0&&owners.every(v=>v===BUSINESS_WHOP_COMPANY_ID)&&products.length>0&&products.every(v=>v===plan.productId),
  currency:p.currency==="usd",
  noTrial:p.trial_period_days===0||p.trial_period_days===null,
  noDeferral:p.metadata!=null&&metadata.subscription_starts_at==null,
  creditAllowance:String(metadata.credits_per_month)===String(quote.monthlyCredits),
  dueNow:due.currency==="usd"&&typeof due.amount==="string"&&/^\d+(?:\.\d{1,2})?$/.test(due.amount)&&money(Number(due.amount),quote.totalCents),
  term:billTypes.length>0&&billTypes.every(x=>x===(annual?"one_time":"renewal"))&&(annual?p.expiration_days===365&&p.billing_period===null:p.billing_period===30&&p.expiration_days===null),
  price:annual?money(p.initial_price,quote.totalCents)&&money(p.renewal_price,0):money(p.initial_price,0)&&money(p.renewal_price,quote.totalCents)
 };
}
export function verifySpaceWhopVariant(raw:unknown,plan:SpaceWhopPlan){return Object.values(inspectSpaceWhopVariant(raw,plan)).every(Boolean)}
// Pure UTC schedule for a verified paid term. Persist grants with UNIQUE(payment_id, installment).
// Monthly renewals require a new verified payment. Annual access is exactly 365 days;
// 12 allocations, one at payment and every 30 days thereafter. No rollover decision here.
export function spaceGrantSchedule(plan:SpaceWhopPlan,paidAt:string){
 const start=Date.parse(paidAt);
 if(!Number.isFinite(start))throw Error("invalid_paid_at");
 const quote=spaceSubscriptionQuote(plan.pack,plan.billing),day=86400000;
 const end=start+(plan.billing==="annual"?365:30)*day;
 return {endsAt:new Date(end).toISOString(),grants:Array.from({length:quote.months},(_,i)=>({installment:i+1,availableAt:new Date(start+i*30*day).toISOString(),credits:quote.monthlyCredits}))};
}

// Match the dedicated ledger catalogue against all six owner-confirmed plan
// definitions before allowing a purchase. No partial or duplicate catalogue is valid.
export function verifySpaceBillingCatalog(raw:unknown){
 if(!Array.isArray(raw)||raw.length!==Object.keys(spaceWhopPlans).length)return false;
 const seen=new Set<string>();
 for(const entry of raw){
  const row=obj(entry),plan=spaceWhopPlanById(row.plan_id);
  if(!plan||seen.has(plan.planId))return false;
  const q=spaceSubscriptionQuote(plan.pack,plan.billing),annual=plan.billing==="annual";
  if(row.product_id!==plan.productId||row.subtotal_cents!==q.totalCents||row.monthly_credits!==q.monthlyCredits||
   row.installments!==q.months||row.term_days!==(annual?365:30)||row.renewing!==!annual)return false;
  seen.add(plan.planId);
 }
 return seen.size===Object.keys(spaceWhopPlans).length;
}
