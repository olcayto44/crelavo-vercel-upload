import type {SpaceCommerceLocale} from "./space-commerce-locales";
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
export function spaceMoney(lang:SpaceCommerceLocale,cents:number){return new Intl.NumberFormat(lang,{style:"currency",currency:"USD",currencyDisplay:"narrowSymbol",minimumFractionDigits:cents%100?2:0,maximumFractionDigits:2}).format(cents/100)}
export function spaceCreditPreviewHref(lang:SpaceCommerceLocale,id?:SpacePackageId,billing?:SpaceBillingPeriod){return "/ai-space-design/credits?"+new URLSearchParams({lang,...(id?{pack:id}:{}),...(billing?{billing}:{})})}
export function spaceContactHref(lang:SpaceCommerceLocale){return "/ai-space-design/contact?"+new URLSearchParams({lang})}
export function illustrativeImageCount(id:SpacePackageId,assumedCredits=100){if(!spacePackageIds.includes(id)||!Number.isSafeInteger(assumedCredits)||assumedCredits<=0)return null;return Math.floor(resolveSpaceCreditPack(id).credits/assumedCredits)}
