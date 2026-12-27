const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript"),path=require("node:path");
const cache=new Map();function load(file){if(cache.has(file))return cache.get(file);const exports={};cache.set(file,exports);const code=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;new Function("require","exports",code)(id=>id.startsWith(".")?load(path.join(path.dirname(file),id.endsWith(".ts")?id:id+".ts")):require(id),exports);return exports}
const {legacyVideoSlugs}=load("src/lib/legacy-video-comparison-copy.ts");
const {comparisonLocales,comparisonAlternates,comparisonPath,getLocalComparison,publishedComparisonRoutes,targetComparisonSlugs}=load("src/lib/localized-category-comparisons.ts");
const {comparisonGroup,workflowCopy,workflowPeers}=load("src/lib/comparison-workflows.ts");
const {categoryComparisonSources}=load("src/lib/all-alternative-pages.ts");
assert.equal(new Set(targetComparisonSlugs).size,targetComparisonSlugs.length);
const routes=publishedComparisonRoutes();
assert.equal(new Set(routes.map(x=>x.path)).size,routes.length);
for(const slug of legacyVideoSlugs){
 assert.ok(categoryComparisonSources[slug]?.startsWith("https://"));
 assert.equal(comparisonGroup(slug),slug==="synthesia-alternative"?"avatar":"video");
 assert.ok(workflowPeers(slug).length);
 const alternates=comparisonAlternates(slug);
 assert.equal(Object.keys(alternates).length,13);
 assert.equal(alternates["x-default"],comparisonPath("en",slug));
 for(const locale of comparisonLocales){
  const page=getLocalComparison(locale,slug);
  assert.ok(page?.approved&&page.source&&page.focus.length>(locale==="zh"?8:20)&&page.body.length>(locale==="zh"?25:65),locale+"/"+slug);
  assert.equal(page.space,false);
  assert.ok(workflowCopy(locale,slug));
  assert.equal(alternates[locale],comparisonPath(locale,slug));
  assert.equal(routes.filter(r=>r.locale===locale&&r.slug===slug).length,1);
 }
}
assert.equal(routes.filter(r=>legacyVideoSlugs.includes(r.slug)).length,33);
console.log("33 localized video/avatar comparison routes; "+routes.length+" total localized comparison routes; unique routes and reciprocal alternates OK.");
