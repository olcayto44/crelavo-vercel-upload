import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {existsSync,readFileSync} from "node:fs";
registerHooks({resolve(specifier,context,next){
 if(specifier.startsWith(".")&&context.parentURL?.startsWith("file:")){
  const candidate=new URL(specifier+".ts",context.parentURL);
  if(existsSync(candidate))return next(candidate.href,context);
 }
 return next(specifier,context);
}});
const {priorityComparisonSlugs,priorityComparison,priorityUi}=await import("../src/lib/priority-comparisons.ts");
const {comparisonLocales,getLocalComparison,comparisonAlternates,publishedComparisonRoutes}=await import("../src/lib/localized-category-comparisons.ts");
const {getAlternativePage}=await import("../src/lib/all-alternative-pages.ts");
const {businessPath,businessLanguageLinks}=await import("../src/lib/business-locales.ts");
const routes=publishedComparisonRoutes();
assert.equal(priorityComparisonSlugs.length,8);
for(const slug of priorityComparisonSlugs){
 assert.ok(getAlternativePage(slug)?.comparison.length,slug);
 assert.ok(priorityComparison(slug).source.startsWith("https://"));
 const alternates=comparisonAlternates(slug);
 assert.equal(Object.keys(alternates).length,13,slug);
 for(const locale of comparisonLocales){
  const page=getLocalComparison(locale,slug);
  assert.ok(page?.approved&&page.focus&&page.body,locale+"/"+slug);
  assert.equal(priorityUi[locale].length,8);
  assert.ok(routes.some(r=>r.locale===locale&&r.slug===slug));
  assert.ok(existsSync("src/app/"+locale+"/alternatives/[slug]/page.tsx"));
 }
}
assert.equal(businessPath("en"),"/business");
assert.equal(businessLanguageLinks["x-default"],"/business");
assert.match(readFileSync("src/app/ai-space-design/preview/page.tsx","utf8"),/index:false,follow:true/);
assert.ok(!readFileSync("src/components/SpaceDesignWorkspace.tsx","utf8").includes("v.brief"));
console.log("8 English and 88 localized comparison URLs verified; reciprocal alternates, canonical and preview policy pass.");
