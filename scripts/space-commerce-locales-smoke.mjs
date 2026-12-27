import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {existsSync} from "node:fs";
registerHooks({resolve(specifier,context,next){if(specifier.startsWith(".")&&context.parentURL?.startsWith("file:")){const candidate=new URL(specifier+".ts",context.parentURL);if(existsSync(candidate))return next(candidate.href,context);}return next(specifier,context);}});
const {spaceCommerceLocales,parseSpaceCommerceLocale,spaceCommerceLocaleName,spaceCommerceLanding}=await import("../src/lib/space-commerce-locales.ts");
const {spaceCreditText,commerceStudioText}=await import("../src/lib/space-design-credit-copy.ts");
const {spaceCommerceExtraCopy,spaceCommerceStudioExtra}=await import("../src/lib/space-commerce-extra-copy.ts");
const {spaceCreditPreviewHref,spaceContactHref,spaceMoney,spaceSubscriptionQuote}=await import("../src/lib/space-design-credit-packs.ts");
assert.equal(new Set(spaceCommerceLocales).size,12);
for(const locale of spaceCommerceLocales){
 assert.equal(parseSpaceCommerceLocale(locale),locale);
 assert(spaceCommerceLocaleName(locale));assert(spaceCommerceLanding(locale).startsWith("/"));
 for(const key of Object.keys(spaceCommerceExtraCopy)) assert(spaceCreditText(locale,key),locale+"/"+key);
 for(const key of Object.keys(spaceCommerceStudioExtra)) assert(commerceStudioText(locale,key),locale+"/"+key);
 assert(spaceCreditPreviewHref(locale,"professional","annual").includes("lang="+locale+"&pack=professional&billing=annual"));
 assert(spaceContactHref(locale).includes("lang="+locale));
 assert(spaceMoney(locale,44100));
 assert.equal(spaceSubscriptionQuote("professional","annual").checkoutEnabled,false);
}
for(const locale of ["nl","it","el","ro","az"]){assert.notEqual(spaceCreditText(locale,"paymentClosed"),spaceCreditText("en","paymentClosed"));assert.notEqual(commerceStudioText(locale,"packages"),commerceStudioText("en","packages"))}
assert.equal(parseSpaceCommerceLocale("invalid"),"en");
console.log("PASS: 12 commerce languages, all copy keys, routes, billing and disabled checkout");
