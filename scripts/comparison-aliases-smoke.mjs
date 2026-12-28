import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import config from "../next.config.mjs";
registerHooks({resolve(specifier,context,nextResolve){try{return nextResolve(specifier,context)}catch(err){if(specifier.startsWith(".")&&!/\.[a-z]+$/i.test(specifier))return nextResolve(specifier+".ts",context);throw err}}});
const {alternativePages,comparisonAliases,canonicalComparisonSlug,getAlternativePage}=await import("../src/lib/all-alternative-pages.ts");
const {publishedComparisonSlugs,publishedComparisonRoutes,comparisonAlternates}=await import("../src/lib/localized-category-comparisons.ts");
const redirects=await config.redirects();
const slugs=new Set(alternativePages.map(p=>p.slug));
assert.equal(slugs.size,alternativePages.length);
for(const [from,to] of Object.entries(comparisonAliases)){
 assert.equal(canonicalComparisonSlug(from),to);assert.ok(!slugs.has(from));assert.ok(getAlternativePage(to),to);
 const rules=redirects.filter(r=>r.source==="/alternatives/"+from&&!r.has);assert.equal(rules.length,1);assert.equal(rules[0].destination,"/alternatives/"+to);assert.equal(rules[0].permanent,true);
 const alternates=comparisonAlternates(to);assert.equal(Object.keys(alternates).length,13);
 assert.ok(!alternativePages.some(p=>p.relatedSlugs.includes(from)),from);
}
assert.equal(Object.keys(comparisonAliases).length,7);
assert.equal(publishedComparisonSlugs().length,74);assert.equal(publishedComparisonRoutes().length,814);
assert.ok(readFileSync("src/app/sitemap.ts","utf8").includes('...Object.keys(comparisonAliases).map(slug=>"/alternatives/"+slug)'));
console.log("comparison-aliases-smoke: seven permanent aliases; 74 canonical comparison families, 814 translated routes preserved");
