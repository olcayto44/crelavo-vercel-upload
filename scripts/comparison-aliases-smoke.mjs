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

const {guideSlugs,guideLocales,guideRoutes,getDecisionGuide,guideAlternates}=await import("../src/lib/decision-guides.ts");
const {localizedAlternativeRouteSlugs,getLocalComparison}=await import("../src/lib/localized-category-comparisons.ts");
const {workflowDestination}=await import("../src/lib/comparison-workflow-routes.ts");
assert.equal(guideSlugs.length,9);assert.equal(guideRoutes().length,108);assert.equal(new Set(guideRoutes().map(x=>x.path)).size,108);
const geo=readFileSync("public/llms.txt","utf8");
for(const {locale,slug,path} of guideRoutes()){
 const g=getDecisionGuide(locale,slug);assert(g&&g.title&&g.body.length>40&&g.check.length>20,locale+" "+slug);
 assert.equal(Object.keys(guideAlternates(slug)).length,13);
 assert.equal(getLocalComparison(locale==="en"?"tr":locale,slug),undefined);
 assert(g.comparisons.every(s=>getAlternativePage(s)&&getLocalComparison(locale==="en"?"tr":locale,s)?.approved));
 assert(g.related.every(s=>getDecisionGuide(locale,s)));
 if("kind" in g){assert(g.question&&g.answer);const {hubCategoryLinks}=await import("../src/lib/comparison-hub.ts");assert.ok(hubCategoryLinks(locale)[g.kind==="space"?"space":"business"]);}else{const dest=workflowDestination(locale,g.workflow);assert(dest?.path&&dest.locale===locale,locale+" "+slug);}
 assert(geo.includes("https://www.crelavo.com"+path+")"),path);
 if(locale!=="en"){assert(localizedAlternativeRouteSlugs(locale).includes(slug));assert(readFileSync("src/app/"+locale+"/alternatives/[slug]/page.tsx","utf8").includes("localizedAlternativeRouteSlugs"));}
}
assert.equal(new Set(guideRoutes().map(x=>getDecisionGuide(x.locale,x.slug).title)).size,108);
assert.ok(readFileSync("src/app/sitemap.ts","utf8").includes("guideRoutes().map"));
console.log("decision-guides-smoke: 9 independent guides in 12 languages; 108 unique routes, reciprocal language links, localized workflow destinations and related guides");

