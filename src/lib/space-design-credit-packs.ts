import type {SpaceLanguage} from "./space-design-i18n.ts";
import {spacePackageIds,type SpacePackageId} from "./space-design-product.ts";
// Proposed denominations for owner review. No checkout or verified tariff.
export const spaceCreditDrafts=[
 {id:"starter",usd:19,credits:1500},
 {id:"professional",usd:49,credits:4500},
 {id:"business",usd:99,credits:10000}
] as const;
export const SPACE_ANNUAL_DISCOUNT=25;
export const spaceBillingPeriods=["monthly","annual"] as const;
export type SpaceBillingPeriod=typeof spaceBillingPeriods[number];
export const spaceCreditPackPolicy={wallet:"space-design",billingMode:"subscription",provider:"whop",draft:true,checkoutEnabled:false,monthlyAutoRenew:true,annualAutoRenew:false,annualCreditGrant:"monthly",rollover:"unconfirmed"} as const;
export function resolveSpaceCreditPack(id:unknown){return spaceCreditDrafts.find(p=>p.id===id)??spaceCreditDrafts[0]}
export function resolveSpaceBillingPeriod(value:unknown):SpaceBillingPeriod{return spaceBillingPeriods.find(p=>p===value)??"monthly"}
export function spaceSubscriptionQuote(id:unknown,period:unknown){
 const plan=resolveSpaceCreditPack(id),billing=resolveSpaceBillingPeriod(period),annual=billing==="annual";
 const monthlyCents=plan.usd*100,months=annual?12:1,regularCents=monthlyCents*months;
 const totalCents=annual?regularCents*(100-SPACE_ANNUAL_DISCOUNT)/100:regularCents;
 return {id:plan.id,billing,months,totalCents,regularCents,savingsCents:regularCents-totalCents,monthlyEquivalentCents:totalCents/months,monthlyCredits:plan.credits,termCredits:plan.credits*months,autoRenew:!annual,checkoutEnabled:false as const}
}
export function spaceMoney(lang:SpaceLanguage,cents:number){return new Intl.NumberFormat(lang,{style:"currency",currency:"USD",currencyDisplay:"narrowSymbol",minimumFractionDigits:cents%100?2:0,maximumFractionDigits:2}).format(cents/100)}
export function spaceCreditPreviewHref(lang:SpaceLanguage,id?:SpacePackageId,billing?:SpaceBillingPeriod){return "/ai-space-design/credits?"+new URLSearchParams({lang,...(id?{pack:id}:{}),...(billing?{billing}:{})})}
export function spaceContactHref(lang:SpaceLanguage){return "/ai-space-design/contact?"+new URLSearchParams({lang})}
export function illustrativeImageCount(id:SpacePackageId,assumedCredits=100){if(!spacePackageIds.includes(id)||!Number.isSafeInteger(assumedCredits)||assumedCredits<=0)return null;return Math.floor(resolveSpaceCreditPack(id).credits/assumedCredits)}

// Owner-provided Whop catalog. Checkout remains gated until wallet fulfillment is verified.
export const spaceWhopCatalog = {
 starter:{productId:"prod_op9yfuGevb5BV",monthly:"plan_PAr3Yz7nATKEt",annual:"plan_peD4N1UQ7RmVa"},
 professional:{productId:"prod_IdLlfW4OV51sh",monthly:"plan_y7vYdMfDfBhBM",annual:"plan_SLe1ao3Q5pwdc"},
 business:{productId:"prod_aMUbSeywdLDus",monthly:"plan_NCeOF2UDGxCB5",annual:"plan_K31GT883msa3P"}
} as const;
export function spaceWhopCheckoutUrl(id:SpacePackageId,billing:SpaceBillingPeriod){return "https://whop.com/checkout/"+spaceWhopCatalog[id][billing]}
