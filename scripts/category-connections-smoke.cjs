const assert=require("node:assert/strict"),fs=require("node:fs"),{load}=require("./studio-agent-test-loader.cjs");
const {CATEGORIES}=load("src/lib/crelavo/categoryCatalog.ts");
const {categoryConnectionInventory,categoryVideoSettingsInventory}=load("src/lib/category-connection-inventory.ts");
const {isRetiredCategory,isRetiredCategoryPath}=load("src/lib/retired-categories.ts");
const {createBriefFieldsSchema,getCategoryContract}=load("src/lib/studio-agent/requirements.ts");
const {productionTypes,packagesForType}=load("src/lib/production.ts");
const rows=categoryConnectionInventory();
assert.equal(rows.length,28);assert.deepEqual(rows.map(x=>x.id).sort(),CATEGORIES.map(x=>x.id).sort());
assert.deepEqual(rows.map(x=>x.id).sort(),productionTypes.map(x=>x.id).sort());
assert.equal(rows[0].id,"video");
const paths=new Set();
for(const row of rows){
 assert(!isRetiredCategory(row.id));assert(!isRetiredCategoryPath(row.publicPath));assert(!isRetiredCategoryPath(row.workspace));
 assert.equal(row.workspace,"/dashboard/studio/"+row.id.replaceAll("_","-"));
 assert.equal(row.adminJobsPath,"/admin/productions?category="+row.id);
 assert.equal(row.languagePaths["en-US"],row.publicPath);
 for(const [lang,path] of Object.entries(row.languagePaths)){if(lang==="x-default")continue;assert(!paths.has(path));paths.add(path)}
 assert.equal(row.executionReady,false);assert.equal(row.providerTransferReady,false);
 assert(row.studioPacks.length>0);assert.deepEqual(row.legacyPacks.map(p=>p.id),packagesForType(row.id).map(p=>p.id));
 const category=CATEGORIES.find(c=>c.id===row.id),contract=getCategoryContract(row.id);
 assert.equal(row.fieldCount,contract.fields.length);
 for(const p of row.studioPacks){const original=category.packs.find(x=>x.id===p.id);assert.equal(p.credits,original.credits);assert.equal(p.priceLabel,original.priceLabel);if(p.comparison==="same_label_and_credits")assert.equal(p.legacyMatches[0].credits,p.credits);if(p.comparison==="credit_difference")assert.notEqual(p.legacyMatches[0].credits,p.credits)}
 for(const field of contract.fields.filter(f=>f.kind==="select"&&!f.serverOnly)){for(const option of field.options)assert(createBriefFieldsSchema(row.id).safeParse({[field.id]:option}).success);assert(!createBriefFieldsSchema(row.id).safeParse({[field.id]:"_bad_"}).success)}
}
assert.equal(paths.size,140);
const models=categoryVideoSettingsInventory();assert.equal(models.length,4);assert.equal(models.find(m=>m.id==="magi-2").providerCostMicroUSDPerSecond,80000);assert(models.every(m=>!m.dispatchEnabled&&!m.modelLimitsVerified));
const admin=fs.readFileSync("src/app/admin/studio-capabilities/page.tsx","utf8"),jobs=fs.readFileSync("src/app/admin/productions/page.tsx","utf8");
for(const field of ["publicPath","workspace","adminJobsPath","studioPacks","legacyPacks","languagePaths"])assert(admin.includes("inventory[index]."+field));
assert(jobs.includes("productionTypeFilter={category?.id}"));assert(jobs.includes('failuresQuery.eq("production_type",category.id)'));
console.log("PASS category connections: 28 active categories / 140 locale paths, Studio links, admin filters, unchanged tariffs, validated options, no dispatch.");

{
 const {releaseWorkstreamInventory}=load("src/lib/release-workstream-inventory.ts");
 const groups=releaseWorkstreamInventory(),ids=groups.flatMap(g=>g.rows.map(c=>c.id));
 assert.equal(groups.length,8);assert.equal(ids.length,28);assert.equal(new Set(ids).size,28);
 assert.deepEqual(ids.sort(),CATEGORIES.map(c=>c.id).sort());
 assert(groups.every(g=>!g.verifiedRelease&&g.rows.every(c=>!c.executionReady)));
 assert.equal(groups[0].rows.length,2);assert(groups[0].rows.every(c=>c.adapterOperations>=8));
 assert(admin.includes("releaseWorkstreamInventory().map"));
 const prep=fs.readFileSync("src/app/api/studio/subtitle-preparation/route.ts","utf8");
 assert(prep.includes('process.env.VERCEL_ENV!=="production"')&&prep.includes('CRELAVO_STUDIO_SUBTITLE_PREP_TEST_ENABLED')&&prep.includes("paidDispatch:false")&&prep.includes('CRELAVO_STUDIO_VIDEO_EDIT_QUOTE_CANARY_ID'));
 assert(!prep.includes("credit_balances")&&!prep.includes("queue.fal.run"));
 const panel=fs.readFileSync("src/components/studio/VideoEditTestPanel.tsx","utf8");assert(panel.includes("/api/studio/subtitle-preparation")&&panel.includes("Queue subtitle preparation"));
 console.log("PASS: eight workstreams, exact 28-category coverage, fail-closed readiness and isolated subtitle preparation wiring");
}
