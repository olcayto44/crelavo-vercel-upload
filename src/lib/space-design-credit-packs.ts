import type {SpaceLanguage} from "./space-design-i18n.ts";
import {spacePackageIds,type SpacePackageId} from "./space-design-product.ts";
// Proposed denominations for owner review. Intentionally not payable, not a live offer or verified tariff.
export const spaceCreditDrafts=[
 {id:"starter",usd:19,credits:1500},
 {id:"professional",usd:49,credits:4500},
 {id:"business",usd:99,credits:10000}
] as const;
export const spaceCreditPackPolicy={wallet:"space-design",billingMode:"one_time",provider:"whop",draft:true,checkoutEnabled:false} as const;
export function resolveSpaceCreditPack(id:unknown){return spaceCreditDrafts.find(p=>p.id===id)??spaceCreditDrafts[0]}
export function spaceCreditPreviewHref(lang:SpaceLanguage,id?:SpacePackageId){return "/ai-space-design/credits?"+new URLSearchParams({lang,...(id?{pack:id}:{})})}
export function spaceContactHref(lang:SpaceLanguage){return "/ai-space-design/contact?"+new URLSearchParams({lang})}
export function illustrativeImageCount(id:SpacePackageId,assumedCredits=100){if(!spacePackageIds.includes(id)||!Number.isSafeInteger(assumedCredits)||assumedCredits<=0)return null;return Math.floor(resolveSpaceCreditPack(id).credits/assumedCredits)}
