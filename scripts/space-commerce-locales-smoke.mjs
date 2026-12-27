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

const {spaceMarkets,spaceMarketName,spaceMarketStyleName,spaceMarketText,marketDesignPrompt}=await import("../src/lib/space-design-markets.ts");
for(const lang of ["en","tr","de","fr","es","ar","zh"]){
 for(const key of ["target","any","regional","none"]){assert(spaceMarketText(lang,key));if(lang!=="en")assert.notEqual(spaceMarketText(lang,key),spaceMarketText("en",key))}
 for(const m of spaceMarkets){assert(spaceMarketName(lang,m.id));for(const style of m.styles){assert(spaceMarketStyleName(lang,style));assert(marketDesignPrompt(m.id,style).includes(style));}}
}
assert.equal(spaceMarketName("tr","US"),"Amerika Birleşik Devletleri");
assert.equal(spaceMarketName("tr","DE"),"Almanya");
assert.equal(spaceMarketStyleName("tr","Contemporary"),"Çağdaş");
assert.equal(spaceMarketStyleName("zh","Modern Chinese"),"现代中式");
assert.equal(spaceMarketStyleName("en","Modern Chinese"),"Modern Chinese");
assert.equal(marketDesignPrompt("US","Çağdaş"),"");
console.log("PASS: target market labels in 7 Studio languages, stable provider style IDs");

// CSS contract for narrow delivery layouts; browser/device acceptance remains separate.
const {readFileSync}=await import("node:fs");
const deliveryCss=readFileSync(new URL("../src/components/SpaceDesignWorkspace.module.css",import.meta.url),"utf8");
assert.match(deliveryCss,/\.app \.outputCard strong,\.app \.outputCard small,\.deliverySummary dd,\.deliverySummary dt\{[^}]*overflow-wrap:anywhere/);
assert.match(deliveryCss,/@media\(max-width:360px\)\{\s*\.outputGrid,\.deliverySummary dl\{grid-template-columns:minmax\(0,1fr\)\}/);
assert.match(deliveryCss,/\.videoControls button\{min-width:0;flex:1 1 44%\}/);
console.log("PASS: narrow delivery CSS contract (not a physical-device test)");
