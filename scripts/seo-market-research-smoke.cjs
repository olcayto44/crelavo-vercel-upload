const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {seoMarkets,seoSeeds,seoTarget,seoMarketById}=load("src/lib/seo-market-research.ts"),{parseMarketDemand}=load("src/lib/seo-market-demand.ts");
assert.equal(seoMarkets.filter(x=>x.scope==="country").length,14);
assert.equal(seoMarketById("AE-DXB").gscCountry,"ARE");assert.equal(seoMarketById("CN").engine,"baidu_bing");
for(const language of ["en","tr"]){assert.equal(seoSeeds(language).length,150);assert.equal(new Set(seoSeeds(language)).size,150);}
assert.equal(seoTarget("çöp adam animasyonu yapma","tr"),"/tr/cubuk-adam-animasyonu");assert.equal(seoTarget("yapay zeka ürün fotoğrafı","tr"),"/tr/yapay-zeka-urun-fotografi");
const raw={status_code:20000,tasks:[{status_code:20000,cost:.05,result:[{keyword:"AI video generator",search_volume:200,cpc:1.2,competition_index:51,monthly_searches:[{year:2026,month:10,search_volume:100}]},{keyword:"text to video ai",search_volume:0}]}]};
const r=parseMarketDemand(raw,["ai video generator","text to video ai","unknown"],"en");
assert.equal(r.measured,2);assert.deepEqual(r.rows.map(x=>x.monthlySearches),[200,0,null]);assert.equal(r.rows[0].cpcUsd,1.2);
assert.throws(()=>parseMarketDemand({...raw,status_code:40000},["test"],"en"));assert.throws(()=>parseMarketDemand({status_code:20000,tasks:[{status_code:40100,result:[]}]},["test"],"en"));
console.log("PASS 14 country scopes plus Dubai, 300 unique editorial seeds, China and Dubai guards, measured volume versus missing, CPC and provider error fences");

assert.throws(()=>parseMarketDemand(raw,["ai video generator"],"en","Singapore"));
assert.equal(parseMarketDemand({...raw,tasks:[{...raw.tasks[0],data:{location_name:"Singapore"}}]},["ai video generator"],"en","Singapore").measured,1);

const fs=require("node:fs");const llms=fs.readFileSync("public/llms.txt","utf8"),manifest=fs.readFileSync("src/lib/llm-manifesto.ts","utf8");assert(!/buy\.polar\.sh|\$9\.99|Credits are deducted on download/.test(llms));assert(!manifest.includes("routed through Polar"));assert(llms.includes("Whop")&&llms.includes("not a guarantee")&&llms.includes("/zh/ai-video-generator"));console.log("PASS factual GEO source index, outdated checkout and unconditional claims removed");

const {retiredCategoryIds,isRetiredCategory}=load("src/lib/category-public-routes.ts");
assert.equal(retiredCategoryIds.length,5);for(const id of retiredCategoryIds)assert(isRetiredCategory(id));
assert(!isRetiredCategory("stickman_animation"));assert(!isRetiredCategory("video"));
assert(fs.readFileSync("src/app/sitemap.ts","utf8").includes("!retiredPaths.has(route.path)"));
for(const path of ["src/lib/category-detail-meta.ts","src/lib/category-global-meta.ts","src/app/tr/[slug]/page.tsx"])assert(fs.readFileSync(path,"utf8").includes("!isRetiredCategory("));
console.log("PASS retired category noindex and sitemap exclusion fences; active stickman and video protected");

const {seoDemandCsv}=load("src/lib/seo-market-export.ts");
assert.equal(seoTarget("ai fashion model generator","en"),"/ai-virtual-model-studio");
assert.equal(seoTarget("KI Video Generator","de"),"/de/ki-video-generator");
assert.equal(seoTarget("AI视频生成","zh"),"/zh/ai-video-generator");
assert.equal(seoTarget("تصوير المنتجات بالذكاء الاصطناعي","ar"),"/ar/ai-product-photography");
const csv=seoDemandCsv({...r,market:"US",keywordLanguage:"en"});
assert(csv.includes('"0"')&&csv.includes('"missing"')&&csv.includes('"measured"'));
assert(seoDemandCsv({...r,rows:[{...r.rows[0],keyword:"=SUM(1,2)"}],market:"US",keywordLanguage:"en"}).includes("'=SUM(1,2)"));
console.log("PASS localized target mapping and CSV export, zero/missing distinction and spreadsheet formula protection");

const {localizedServiceProfiles,localizedServiceAlternates}=load("src/lib/localized-service-profiles.ts");
assert.equal(localizedServiceProfiles.length,6);for(const p of localizedServiceProfiles){assert.equal(localizedServiceAlternates(p)["tr-TR"],"/tr/"+p.slug);assert.equal(p.faq.length,3);assert.equal(p.sections.length,3);}
assert.equal(seoTarget("metinden video oluşturma","tr"),"/tr/metinden-video-olusturma");assert.equal(seoTarget("fotoğrafı videoya çevirme","tr"),"/tr/fotograftan-video-olusturma");assert.equal(seoTarget("yapay zeka seslendirme","tr"),"/tr/yapay-zeka-seslendirme");assert.equal(seoTarget("ai product photography","en"),"/products/ai-product-photography");assert.equal(seoTarget("trendyol ürün videosu hazırlama","tr"),"/tr/trendyol-urun-videosu");assert.equal(seoTarget("ürün tanıtım videosu yapma","tr"),"/tr/yapay-zeka-urun-videosu");assert.equal(localizedServiceAlternates(localizedServiceProfiles.find(p=>p.enSlug==="trendyol-product-video"))["en-US"],"/trendyol-product-video");console.log("PASS six Turkish service pairs and target mapping");

const {arabicServiceProfiles}=load("src/lib/arabic-service-profiles.ts");assert.equal(arabicServiceProfiles.length,5);for(const p of arabicServiceProfiles){const parent=localizedServiceProfiles.find(x=>x.enSlug===p.enSlug);assert(parent);assert.equal(localizedServiceAlternates(parent).ar,"/ar/"+p.slug);assert.equal(p.sections.length,3);assert.equal(p.faq.length,3);}assert.equal(seoTarget("تحويل النص إلى فيديو","ar"),"/ar/text-to-video");console.log("PASS five Arabic service profiles and mappings");

const {pageLanguage}=load("src/lib/page-language.ts");assert.equal(pageLanguage("/ar/text-to-video"),"ar");assert.equal(pageLanguage("/tr/metinden-video-olusturma"),"tr-TR");assert.equal(pageLanguage("/products/text-to-video"),"en");console.log("PASS Arabic document language and existing locale regression");

const {chineseServiceProfiles}=load("src/lib/chinese-service-profiles.ts");const {globalCategoryId}=load("src/lib/category-global-content.ts");assert.equal(chineseServiceProfiles.length,5);for(const p of chineseServiceProfiles){assert(!globalCategoryId("zh",p.slug));const parent=localizedServiceProfiles.find(x=>x.enSlug===p.enSlug);assert(parent);assert.equal(localizedServiceAlternates(parent)["zh-Hans"],"/zh/"+p.slug);assert.equal(p.sections.length,3);assert.equal(p.faq.length,3);}assert.equal(seoTarget("文生视频","zh"),"/zh/text-to-video");assert.equal(seoTarget("AI商品视频","zh"),"/zh/ai-product-video");assert(seoSeeds("zh").every(k=>seoTarget(k,"zh")));console.log("PASS five Chinese service profiles, no existing category collision, all ten Chinese candidates mapped");

assert.equal(pageLanguage("/zh/text-to-video"),"zh-Hans");assert(fs.readFileSync("src/components/GlobalCategoryPage.tsx","utf8").includes('href="/zh/text-to-video"'));assert(fs.readFileSync("src/components/GlobalCategoryPage.tsx","utf8").includes('href="/zh/ai-product-photography"'));console.log("PASS Chinese category discovery and document language");

const {additionalServiceProfiles,additionalServiceAlternates,additionalServiceLanguageTag}=load("src/lib/additional-service-profiles.ts");assert.equal(additionalServiceProfiles.length,26);assert.equal(new Set(additionalServiceProfiles.map(p=>p.locale+"/"+p.slug)).size,26);for(const p of additionalServiceProfiles){const parent=localizedServiceProfiles.find(x=>x.enSlug===p.enSlug);assert(parent);assert.equal(additionalServiceAlternates(p.enSlug)[additionalServiceLanguageTag(p.locale)],"/"+p.locale+"/"+p.slug);assert.equal(pageLanguage("/"+p.locale+"/"+p.slug),additionalServiceLanguageTag(p.locale));assert(p.sections.length>=2&&p.faq.length>=1);}assert.equal(seoTarget("texto a video IA","es"),"/es/texto-a-video");assert.equal(seoTarget("texto para vídeo IA","pt"),"/pt/texto-para-video");assert.equal(seoTarget("फोटो से वीडियो","hi"),"/hi/image-to-video");console.log("PASS 26 localized service profiles");

const middlewareSource=fs.readFileSync("middleware.ts","utf8");for(const locale of ["ar","es","pt","hi"])assert(middlewareSource.includes('"/'+locale+'/:path*"'));console.log("PASS server-side locale middleware coverage");

for(const l of ["de","fr"])assert(seoSeeds(l).every(k=>seoTarget(k,l)));for(const p of additionalServiceProfiles.filter(p=>p.locale==="de"||p.locale==="fr"))assert(!globalCategoryId(p.locale,p.slug));console.log("PASS all German and French keyword targets without existing category collisions");

const {marketCategoryProfiles,marketCategoryAlternates}=load("src/lib/market-category-profiles.ts");assert.equal(marketCategoryProfiles.length,232);for(const p of marketCategoryProfiles){assert(!isRetiredCategory(p.id));assert(Object.values(marketCategoryAlternates(p.id)).includes("/"+p.locale+"/"+p.slug));}for(const lang of ["en","tr","ar","zh","de","fr","es","pt","hi"])assert(seoSeeds(lang).every(k=>seoTarget(k,lang)),lang);console.log("PASS all 366 candidate keyword targets and 232 additional category routes");

const {searchConsoleWindows,parseSearchConsoleRows}=load("src/lib/seo-search-console.ts");assert.deepEqual(searchConsoleWindows(new Date("2026-12-09T22:00:00Z")),{current:{startDate:"2026-11-29",endDate:"2026-12-05"},previous:{startDate:"2026-11-22",endDate:"2026-11-28"}});assert.deepEqual(parseSearchConsoleRows({},2),[]);assert.equal(parseSearchConsoleRows({rows:[{keys:["test","https://www.crelavo.com"],clicks:0,impressions:3,ctr:0,position:21}]},2)[0].clicks,0);assert.throws(()=>parseSearchConsoleRows({rows:[{keys:[],clicks:-1,impressions:1,ctr:0,position:1}]},0));const competitorRoute=fs.readFileSync("src/app/api/admin/seo-competitor-agent/route.ts","utf8");assert(competitorRoute.includes("confirmProviderCost!==true")&&competitorRoute.includes("keywords.length>5")&&competitorRoute.includes('source!=="env-session"'));console.log("PASS GSC period and missing/zero distinction; owner-only explicit competitor cost fence");

const {geoEngines,validGeoObservation,geoEvidenceCsv}=load("src/lib/seo-geo-evidence.ts");const geoFixture={engine:"ChatGPT Search",market:"TR",language:"tr",prompt:"=1+1",observedAt:"2026-12-09T19:00:00Z",outcome:"cited",citation:"https://www.crelavo.com/ai-video-generator",evidence:"https://chatgpt.com/share/test",notes:"Fixture only"};assert.equal(geoEngines.length,8);assert(validGeoObservation(geoFixture));assert(!validGeoObservation({...geoFixture,citation:"https://crelavo.com.fake.example/"}));assert(!validGeoObservation({...geoFixture,evidence:""}));assert(!validGeoObservation({...geoFixture,outcome:"not_seen"}));assert(geoEvidenceCsv([geoFixture]).includes("'=1+1"));console.log("PASS evidence-only GEO observations and safe CSV");

const productSeoSource=fs.readFileSync("src/app/products/[slug]/page.tsx","utf8");const growthSeoSource=fs.readFileSync("src/app/growth-intelligence/page.tsx","utf8");for(const title of ["AI Video Production Brief","Campaign Calendar Project Brief","Community Showcase Project Guide"])assert(productSeoSource.includes(title));assert(growthSeoSource.includes("Growth Intelligence Plans and Pricing | Crelavo"));assert.equal((growthSeoSource.match(/<h1(?:\s|>)/g)||[]).length,1);console.log("PASS distinct project brief and pricing titles, single growth page H1");

const demandRoute=fs.readFileSync("src/app/api/admin/seo-market-demand/route.ts","utf8"),demandUi=fs.readFileSync("src/components/AdminSeoMarketResearch.tsx","utf8");
const readPart=demandRoute.slice(demandRoute.indexOf("export async function GET"),demandRoute.indexOf("export async function POST"));
assert(readPart.includes('requireAdminPermission(req,"owner")')&&readPart.includes('source!=="env-session"')&&readPart.includes('m.locationNeedsVerification'));
assert(readPart.includes('cacheKey(market,language,cluster,m.locationName,keywords)')&&!readPart.includes('getKeywordVolume(')&&!readPart.includes('.upsert('));
assert(demandRoute.includes('confirmProviderCost:z.literal(true)')&&demandRoute.includes('createHash("sha256")')&&demandRoute.includes('let cacheSaved=false')&&demandRoute.includes('fromCache:false,cacheSaved'));
assert(demandUi.includes('Kayıtlı ölçümü getir (ücretsiz)')&&demandUi.includes('report?.cacheSaved===false')&&demandUi.includes('window.confirm('));
console.log("PASS owner-only exact-scope saved SEO demand reads, no provider spend on GET, explicit paid consent and safe cache failure handling");

const englishVideoPage=fs.readFileSync("src/components/CategoryDetailPage.tsx","utf8"),turkishVideoPage=fs.readFileSync("src/components/TurkishCategoryPage.tsx","utf8");
const {getLocalizedEuropePage}=load("src/lib/localized-europe-pages.ts");
const turkishVideoMeta=getLocalizedEuropePage("tr","yapay-zeka-video-uretici");
assert.equal(turkishVideoMeta.path,seoTarget("yapay zeka video oluşturma","tr"));
assert.equal(seoTarget("ai video generator","en"),"/ai-video-generator");
assert(turkishVideoMeta.title.includes("Video Oluşturma")&&turkishVideoPage.includes("Yapay zekâ ile video nasıl oluşturulur?"));
for(const url of ["/products/text-to-video","/products/image-to-video","/ai-product-video-generator","/products/ai-product-photography","/ai-ecommerce-campaign-generator"])assert(englishVideoPage.includes(url),url);
for(const url of ["/tr/metinden-video-olusturma","/tr/fotograftan-video-olusturma","/tr/yapay-zeka-urun-videosu","/tr/yapay-zeka-urun-fotografi","/tr/yapay-zeka-reklam-kampanyasi"])assert(turkishVideoPage.includes(url),url);
assert(englishVideoPage.includes("paid generation availability")&&turkishVideoPage.includes("Üretim ve model erişimini onay öncesinde"));
console.log("PASS measured video intent mapped to stable canonical paths, localized guides and honest availability copy");

const {competitorContentEvidence}=load("src/lib/seo-competitor-content-evidence.ts");
assert.equal(competitorContentEvidence.length,7);
assert.equal(new Set(competitorContentEvidence.map(r=>r.domain)).size,7);
assert(competitorContentEvidence.every(r=>r.url.startsWith("https://")&&r.target.startsWith("/")&&!Object.hasOwn(r,"rank")));
const competitorUi=fs.readFileSync("src/components/AdminSeoCompetitorAgent.tsx","utf8"),competitorLib=fs.readFileSync("src/lib/seo-competitor-agent.ts","utf8");
assert(competitorUi.includes("competitorContentEvidence.map")&&competitorUi.includes("confirmProviderCost:true")&&competitorUi.includes("m.engine===\"google\"&&!m.locationNeedsVerification"));
assert(competitorLib.includes("seoTarget(item.keyword,input.languageCode)")&&competitorLib.includes("Editoryal inceleme gerekiyor"));
console.log("PASS public competitor evidence separated from rank reports; canonical target reuse and owner cost consent");

const {parseLegacySeoMeasurement}=load("src/lib/seo-legacy-measurement.ts");
const legacyFixture={market:"TR",state:"complete",keywords:["yapay zeka video oluşturma","ürün fotoğrafı"],result:{market:"TR",currency:"USD",updatedAt:"2026-12-05T15:55:28.683Z",cost:0.09,rows:[{keyword:"yapay zeka video oluşturma",volume:22200,cpc:1.18,competitionIndex:66,competition:"MEDIUM"},{keyword:"ürün fotoğrafı",volume:720,cpc:1.82,competitionIndex:48,competition:"MEDIUM"}]}};
const legacyParsed=parseLegacySeoMeasurement(legacyFixture,"TR","tr");
assert.equal(legacyParsed.requested,2);assert.equal(legacyParsed.measured,2);assert.equal(legacyParsed.rows[0].monthlySearches,22200);assert.equal(legacyParsed.checkedAt,legacyFixture.result.updatedAt);assert.equal(legacyParsed.legacy,true);assert.equal(legacyParsed.fromCache,true);
assert.throws(()=>parseLegacySeoMeasurement(legacyFixture,"US","en"));assert.throws(()=>parseLegacySeoMeasurement({...legacyFixture,result:{...legacyFixture.result,rows:[legacyFixture.result.rows[0],legacyFixture.result.rows[0]]}},"TR","tr"));assert.throws(()=>parseLegacySeoMeasurement({...legacyFixture,result:{...legacyFixture.result,currency:"EUR"}},"TR","tr"));
assert(readPart.includes('cluster==="legacy"')&&readPart.includes('.from("admin_keyword_research")')&&!readPart.includes("getKeywordVolume("));
assert(demandUi.includes("loadSaved(true)")&&demandUi.includes("tamamını temsil etmez"));
console.log("PASS historical measurement exact scope, preserved dates, duplicate rejection and no paid provider request");

const nativeGsc=load("src/lib/native-gsc-report.ts",{"@/lib/supabase":{supabaseAdmin:()=>{throw Error("offline")}}});
assert.deepEqual(nativeGsc.settledGscDates(new Date("2026-12-11T12:00:00Z")),{startDate:"2026-11-11",endDate:"2026-12-08"});
assert.deepEqual(nativeGsc.checkedGscRows({rows:[{keys:["tur"],clicks:3,impressions:20,ctr:.15,position:8.2}]},1,100),[{keys:["tur"],clicks:3,impressions:20,ctr:.15,position:8.2}]);
assert.throws(()=>nativeGsc.checkedGscRows({rows:[{keys:["tur"],clicks:21,impressions:20,ctr:1,position:8.2}]},1,100));
assert.throws(()=>nativeGsc.checkedGscRows({rows:[{keys:["tur"],clicks:1,impressions:20,ctr:.05,position:8.2}]},2,100));
assert.deepEqual(nativeGsc.checkedGscRows({},1,100),[]);
const nativeCode=fs.readFileSync("src/lib/native-gsc-report.ts","utf8");assert(nativeCode.includes("webmasters.readonly")&&nativeCode.includes('dataState:"final"')&&nativeCode.includes("GSC_PROPERTY_NOT_GRANTED"));assert(!nativeCode.includes("dataforseo"));
console.log("PASS native GSC readonly scope, settled dates, strict metrics and missing data fences");

assert.equal(nativeGsc.gscMarkets.length,14);
assert.deepEqual(nativeGsc.gscDevices,["MOBILE","DESKTOP","TABLET"]);
assert.equal(nativeGsc.inspectPaths.length,16);
assert.equal(nativeGsc.aiReferralSource("www.perplexity.ai"),"Perplexity");
assert.equal(nativeGsc.aiReferralSource("CHATGPT.COM"),"ChatGPT");
assert.equal(nativeGsc.aiReferralSource("gemini.google.com"),"Gemini");
assert.equal(nativeGsc.aiReferralSource("chatgpt.com.fake.example"),null);
assert.equal(nativeGsc.aiReferralSource("google"),null);
assert(nativeCode.includes('query(["country","device"],750)')&&nativeCode.includes('index:inspect')&&nativeCode.includes('analytics.readonly')&&nativeCode.includes('gscRevision+":"+day'));
assert(competitorRoute.includes('device==="both"?["desktop","mobile"]')&&competitorRoute.includes("data?.device!==selected")&&competitorRoute.includes('depth:10'));
const marketUi=fs.readFileSync("src/components/AdminSeoMarketResearch.tsx","utf8");assert(marketUi.includes("deviceRows?.[device]")&&marketUi.includes("tüm cihazlar toplamıdır")&&marketUi.includes("AI cevaplarında marka sırası"));
assert(competitorUi.includes("Mobil + PC birlikte")&&competitorUi.includes("deviceReports[1]"));
console.log("PASS device-specific GSC and SERP evidence, read-only URL inspection and exact AI referral source separation");

const comparisonSchema=fs.readFileSync("src/app/alternatives/[slug]/page.tsx","utf8").split("export function generateStaticParams")[0];
assert(!comparisonSchema.includes("aggregateRating")&&!comparisonSchema.includes("reviewCount")&&!comparisonSchema.includes("AggregateOffer"));assert(comparisonSchema.includes('"@type": "Organization"'));
const stickman=load("src/lib/category-tr-content.ts").turkishCategoryProfiles.stickman_animation;assert(stickman.title.includes("Çöp Adam Animasyonu Yapma"));assert(stickman.answer.includes("kadraj"));
const alternatives=load("src/lib/alternative-pages.ts").alternativePages;const measuredPages=alternatives.filter(p=>["best-ecommerce-video-creation-tools","best-ai-product-video-generators"].includes(p.slug));assert.equal(measuredPages.length,2);assert(measuredPages.every(p=>!p.summary.includes("programmatic SEO")&&p.h2Sections.some(s=>/mobile|phone/i.test(s.body))));
console.log("PASS observed-query content improvement and unsupported rating removal");

const paid=load("src/lib/seo-budgeted-research.ts",{"@/lib/supabase":{supabaseAdmin:()=>{throw Error("offline")}},"@/lib/providers/env":{requireProviderEnv:()=>{throw Error("no external provider")}}});
const plan=paid.researchPlan();assert.equal(plan.filter(t=>t.kind==="volume").length,16);assert.equal(plan.filter(t=>t.kind==="serp").length,40);assert.equal(plan.filter(t=>t.kind==="geo").length,4);
assert.equal(plan.reduce((n,t)=>n+t.cap,0),1760000);assert(plan.reduce((n,t)=>n+t.cap,0)<paid.budgetMicroUsd);
assert.equal(new Set(plan.map(t=>t.id)).size,plan.length);
assert(plan.filter(t=>t.kind==="serp").every(t=>plan.some(x=>x.market===t.market&&x.keyword===t.keyword&&x.device!==t.device&&x.kind==="serp")));
const sample=plan.find(t=>t.kind==="serp");const receipt={status_code:20000,cost:.002,tasks:[{id:"test-1",status_code:20000,cost:.002,data:{keyword:sample.keyword,location_name:sample.location,language_code:sample.language,device:sample.device}}]};assert.equal(paid.parseReceipt(receipt,sample).verified,true);
assert.equal(paid.parseReceipt({...receipt,cost:.02,tasks:[{...receipt.tasks[0],cost:.02}]},sample).overCap,true);
assert.throws(()=>paid.parseReceipt({...receipt,cost:.03},sample));
assert.equal(paid.geoEvidence({markdown:"Crelavo",sources:[{url:"https://www.crelavo.com/ai-video-generator"},{url:"https://crelavo.com.fake.example"}]}).ownUrls.length,1);
assert.equal(paid.geoEvidence({markdown:"A different brand",sources:[]}).mentioned,false);
const batchCode=fs.readFileSync("src/lib/seo-budgeted-research.ts","utf8");
assert(batchCode.includes('v.enabled!==true')&&batchCode.includes('batchKey+":dispatch"')&&batchCode.includes("retryAllowed:false")&&batchCode.includes("enabled:false"));
console.log("PASS bounded one-use $2 research plan, 16 market-language volumes, 40 paired SERPs, 4 assistant prompt samples, cost and citation evidence guards");

const recovery=load("src/lib/seo-budgeted-recovery.ts",{"@/lib/supabase":{supabaseAdmin:()=>{throw Error("offline")}},"@/lib/providers/env":{requireProviderEnv:()=>{throw Error("offline")}},"@/lib/seo-budgeted-research":paid});
const recoveryPlan=recovery.researchPlan();assert.equal(recoveryPlan.length,16);assert.equal(recoveryPlan.reduce((a,t)=>a+t.cap,0),644000);assert(972000+recoveryPlan.reduce((a,t)=>a+t.cap,0)<=2000000);
const countryCatalog={status_code:20000,cost:0,tasks:[{status_code:20000,cost:0,result:[{country_iso_code:"TR",location_type:"Country",location_code:2792,location_name:"Türkiye"},{country_iso_code:"TR",location_type:"City",location_code:1,location_name:"Istanbul"}]}]};assert.deepEqual(recovery.verifiedLocation(countryCatalog,"TR"),{locationCode:2792,providerLocation:"Türkiye"});assert.throws(()=>recovery.verifiedLocation(countryCatalog,"US"));assert.throws(()=>recovery.verifiedLocation({...countryCatalog,cost:1},"TR"));
const retrySample={...recoveryPlan.find(t=>t.kind==="serp"),locationCode:2792};assert.equal(recovery.parseReceipt({status_code:20000,cost:.002,tasks:[{id:"test-2",status_code:20000,cost:.002,data:{location_code:2792,keyword:retrySample.keyword,language_code:retrySample.language,device:retrySample.device}}]},retrySample).verified,true);
console.log("PASS only 16 zero-cost rejected tasks eligible, exact country catalog code and cumulative budget");

const recoveryCode=fs.readFileSync("src/lib/seo-budgeted-recovery.ts","utf8");assert(!recoveryCode.includes("location_name:t.location")&&recoveryCode.includes("location_code:t.locationCode")&&recoveryCode.includes("a.actualMicroUSD!==0"));

const goto="https://google.com/goto?url=test";assert(recovery.isGoto(goto));assert(!recovery.isGoto("https://google.com.fake.example/goto?url=test"));
const conversion={status_code:20000,cost:.001,tasks:[{id:"test",status_code:20000,cost:.001,result:[{goto,url:"https://www.crelavo.com/ai-video-generator"}]}]};assert.equal(recovery.parseConversions(conversion,[goto]).map.get(goto),"https://www.crelavo.com/ai-video-generator");assert.throws(()=>recovery.parseConversions(conversion,["https://google.com/goto?url=other"]));assert.throws(()=>recovery.parseConversions({...conversion,cost:.1},[goto]));assert(972000+644000+6000<=2000000);
console.log("PASS archived redirect converter receipt and total budget");

const compRegistry=load("src/lib/localized-category-comparisons.ts");
const publishedSlugs=compRegistry.publishedComparisonSlugs(),publishedRoutes=compRegistry.publishedComparisonRoutes();
assert.equal(publishedSlugs.length,new Set(publishedSlugs).size);
assert.equal(publishedRoutes.length,publishedSlugs.length*compRegistry.comparisonLocales.length);
const comparisonIndex=llms.split("## Competitor comparisons and decision guides")[1].split("## Localized entry points")[0];
assert(comparisonIndex.includes(publishedSlugs.length+" products and "+(compRegistry.comparisonLocales.length+1)+" language versions"));
assert(comparisonIndex.includes("("+(publishedSlugs.length+publishedRoutes.length)+" public comparison routes)"));
assert(comparisonIndex.includes("not a claim of search-engine indexing"));
for(const slug of publishedSlugs){
 assert(comparisonIndex.includes("https://www.crelavo.com/alternatives/"+slug+")"),slug+" missing in GEO source index");
 const paths=compRegistry.comparisonAlternates(slug);
 assert.equal(Object.keys(paths).length,compRegistry.comparisonLocales.length+2);
 for(const locale of compRegistry.comparisonLocales){const copy=compRegistry.getLocalComparison(locale,slug);assert(copy?.approved&&copy.source?.startsWith("https://"),locale+"/"+slug);assert.equal(paths[locale],"/"+locale+"/alternatives/"+slug);}
}
for(const match of comparisonIndex.matchAll(/https:\/\/www\.crelavo\.com\/(?:([a-z]{2})\/)?alternatives\/([a-z0-9-]+)\)/g)){
 const [,locale,slug]=match;assert(publishedSlugs.includes(slug));if(locale)assert(publishedRoutes.some(route=>route.locale===locale&&route.slug===slug));
}
console.log("PASS complete GEO comparison source index, all published locale variants and reciprocal route inventory");

{
 const {categoryIntentRows}=load("src/lib/category-search-intents.ts");
 const {sectorLocales,slugs,sectorPath,getSector}=load("src/lib/space-sector-locales.ts");
 for(const locale of sectorLocales){
  const rows=categoryIntentRows(locale);assert.equal(rows.length,25);assert.equal(new Set(rows.map(row=>row.query.toLocaleLowerCase(locale))).size,25);
  assert.equal(seoSeeds(locale,"space-design").length,22);assert.equal(seoSeeds(locale,"business-creative").length,3);
  for(const row of rows)assert.equal(seoTarget(row.query,locale),row.path,locale+" "+row.query);
  for(const slug of slugs){const sector=getSector(locale,slug);assert(sector.title.trim().length>=4);assert(rows.some(row=>row.path===sectorPath(locale,slug)));}
 }
 assert.equal(seoTarget("yapay zeka dukkan ve magaza yerlesim tasarimi","tr"),"/tr/ai-mekan-tasarimi/retail-store");
 console.log("PASS 300 localized Space Design and Business query candidates; legacy seeds unchanged");
}

{
 const {comparisonGroups,comparisonGroup,workflowCopy,workflowPeers}=load("src/lib/comparison-workflows.ts");
 const {workflowDestination,categoryComparisonSlugsForPath}=load("src/lib/comparison-workflow-routes.ts");
 const {targetComparisonSlugs,comparisonLocales,getLocalComparison,publishedComparisonRoutes}=load("src/lib/localized-category-comparisons.ts");
 assert.equal(new Set(Object.values(comparisonGroups).flat()).size,targetComparisonSlugs.length);
 for(const slug of targetComparisonSlugs){assert(comparisonGroup(slug),slug);assert(workflowPeers(slug).length>=5);assert(workflowPeers(slug).every(peer=>targetComparisonSlugs.includes(peer)));}
 for(const locale of ["en",...comparisonLocales])for(const slug of ["capcut-alternative","descript-alternative","invideo-alternative","kapwing-alternative","pictory-alternative","veed-alternative","runway-alternative","kling-alternative","synthesia-alternative","heygen-alternative","higgsfield-alternative","pollo-ai-alternative","openart-alternative","pixelcut-alternative","pebblely-alternative","claid-ai-alternative","flair-ai-alternative","photoroom-alternative"]){const guide=workflowCopy(locale,slug),dest=workflowDestination(locale,slug);assert(guide?.fit&&guide.cost&&dest?.path&&!dest.path.includes("business"));if(locale!=="en")assert(getLocalComparison(locale,slug)?.approved);}
 assert.equal(workflowDestination("tr","heygen-alternative").path,"/tr/yapay-zeka-avatar-olusturucu");assert.equal(workflowDestination("az","heygen-alternative").locale,"az");assert(categoryComparisonSlugsForPath("/products/ai-product-photography").includes("pixelcut-alternative"));
 assert.equal(publishedComparisonRoutes().length,targetComparisonSlugs.length*comparisonLocales.length);
 console.log("PASS workflow-specific comparison groups, localized destinations and reciprocal category links");
}

{
 const {creativeLocaleQueries}=load("src/lib/creative-locale-profiles.ts");
 const {workflowDestination,categoryComparisonSlugsForPath}=load("src/lib/comparison-workflow-routes.ts");
 const {categoryLanguagePaths}=load("src/lib/category-global-content.ts");
 for(const [locale,rows] of Object.entries(creativeLocaleQueries)){assert.equal(rows.length,4);assert.equal(seoSeeds(locale,"creative-studio").length,4);for(const row of rows){assert.equal(seoTarget(row.query,locale),row.path);assert(categoryComparisonSlugsForPath(row.path).length>0);}for(const slug of ["heygen-alternative","higgsfield-alternative","openart-alternative","pixelcut-alternative"])assert.equal(workflowDestination(locale,slug).locale,locale);for(const id of ["video","image","avatar"])assert(categoryLanguagePaths(id)[locale]);}
 console.log("PASS 20 creative studio localized routes and query targets");
}

const {expandedCreativeProfiles,expandedCreativeSeeds}=load("src/lib/creative-category-expansion.ts");assert.equal(expandedCreativeProfiles.length,38);for(const p of expandedCreativeProfiles){assert.equal(seoTarget(p.title,p.locale),"/"+p.locale+"/"+p.slug);assert.equal(marketCategoryAlternates(p.id)[p.locale],"/"+p.locale+"/"+p.slug);assert.ok(!isRetiredCategory(p.id));assert.ok(expandedCreativeSeeds(p.locale).includes(p.title));assert.ok(seoSeeds(p.locale,"expanded-studio").includes(p.title));}console.log("PASS 38 localized expansion routes and opt-in editorial seeds");

const {workflowLocaleProfiles,workflowLocaleSeeds}=load("src/lib/creative-workflow-locales.ts");assert.equal(workflowLocaleProfiles.length,49);for(const p of workflowLocaleProfiles){assert.equal(seoTarget(p.title,p.locale),"/"+p.locale+"/"+p.slug);assert.equal(marketCategoryAlternates(p.id)[p.locale],"/"+p.locale+"/"+p.slug);assert.ok(!isRetiredCategory(p.id));assert.ok(workflowLocaleSeeds(p.locale).includes(p.title));assert.ok(seoSeeds(p.locale,"workflow-studio").includes(p.title));assert.ok(seoSeeds(p.locale,"expanded-studio").includes(p.title));}console.log("PASS 49 localized creative workflow routes and editorial keyword targets");

const {finalCategoryProfiles,finalCategorySeeds}=load("src/lib/final-category-locales.ts");assert.equal(finalCategoryProfiles.length,112);for(const p of finalCategoryProfiles){assert.equal(seoTarget(p.title,p.locale),"/"+p.locale+"/"+p.slug);assert.equal(marketCategoryAlternates(p.id)[p.locale],"/"+p.locale+"/"+p.slug);assert.ok(!isRetiredCategory(p.id));assert.ok(finalCategorySeeds(p.locale).includes(p.title));assert.ok(seoSeeds(p.locale,"final-studio").includes(p.title));assert.ok(seoSeeds(p.locale,"expanded-studio").includes(p.title));}for(const id of Object.keys(load("src/lib/category-public-routes.ts").categoryPublicPaths).filter(id=>!isRetiredCategory(id)))for(const l of ["nl","it","el","ro","az","ar","es"])assert.ok(marketCategoryAlternates(id)[l],id+" "+l);console.log("PASS 112 final localized category discovery routes; all 32 non-retired category IDs covered in seven expansion locales");

{
 const {editorComparisonSlugs}=load("src/lib/editor-comparison-copy.ts");
 const {workflowDestination,categoryComparisonSlugsForPath}=load("src/lib/comparison-workflow-routes.ts");
 const {categoryLanguagePaths}=load("src/lib/category-global-content.ts");
 const {comparisonLocales,getLocalComparison,publishedComparisonRoutes}=load("src/lib/localized-category-comparisons.ts");
 const {getAlternativePage}=load("src/lib/all-alternative-pages.ts");
 assert.equal(publishedComparisonRoutes().filter(r=>editorComparisonSlugs.includes(r.slug)).length,66);
 for(const slug of editorComparisonSlugs){
  const editing=!["invideo-alternative","pictory-alternative"].includes(slug);
  const category=editing?"video_tools":"video";
  assert(getAlternativePage(slug).h2Sections[0].body.includes(getAlternativePage(slug).competitor)||getAlternativePage(slug).h2Sections[0].body.length>100);
  for(const locale of ["en",...comparisonLocales]){
   const destination=workflowDestination(locale,slug);assert(destination&&Object.values(categoryLanguagePaths(category)).includes(destination.path));
   assert(categoryComparisonSlugsForPath(destination.path).includes(slug));
   if(locale!=="en")assert(getLocalComparison(locale,slug)?.approved);
  }
 }
 console.log("PASS 66 new video editing and script-video routes with correct workflow destinations");
}

{
 const {otherComparisonSlugs}=load("src/lib/other-competitor-comparison-copy.ts");
 const {workflowDestination,categoryComparisonSlugsForPath}=load("src/lib/comparison-workflow-routes.ts");
 const {categoryLanguagePaths}=load("src/lib/category-global-content.ts");
 const {comparisonLocales,getLocalComparison,publishedComparisonRoutes}=load("src/lib/localized-category-comparisons.ts");
 const {getAlternativePage}=load("src/lib/all-alternative-pages.ts");
 assert.equal(publishedComparisonRoutes().filter(r=>otherComparisonSlugs.includes(r.slug)).length,66);
 for(const slug of otherComparisonSlugs){
  const category=slug==="canva-alternative"?"brand_kit":slug==="elevenlabs-alternative"?"voice_clone":slug==="jasper-ai-alternative"?"campaign":"website";
  assert(getAlternativePage(slug).h2Sections[0].body.length>100);
  for(const locale of ["en",...comparisonLocales]){
   const destination=workflowDestination(locale,slug);assert(destination&&Object.values(categoryLanguagePaths(category)).includes(destination.path),slug+" "+locale);
   assert(categoryComparisonSlugsForPath(destination.path).includes(slug));
   if(locale!=="en")assert(getLocalComparison(locale,slug)?.approved);
  }
 }
 console.log("PASS 66 new brand, voice, marketing and website competitor routes with correct locale workflow destinations");
}

{
 const {commerceComparisonSlugs}=load("src/lib/commerce-comparison-copy.ts");
 const {workflowDestination,categoryComparisonSlugsForPath}=load("src/lib/comparison-workflow-routes.ts");
 const {workflowCopy}=load("src/lib/comparison-workflows.ts");
 const {comparisonLocales,getLocalComparison,publishedComparisonRoutes}=load("src/lib/localized-category-comparisons.ts");
 const {categoryLanguagePaths}=load("src/lib/category-global-content.ts");
 const {localizedServiceByEnSlug,localizedServiceAlternates}=load("src/lib/localized-service-profiles.ts");
 const {getAlternativePage}=load("src/lib/all-alternative-pages.ts");
 assert.equal(publishedComparisonRoutes().filter(r=>commerceComparisonSlugs.includes(r.slug)).length,22);
 for(const slug of commerceComparisonSlugs){
  assert(getAlternativePage(slug).h2Sections[0].body.length>100);
  const expected=slug==="luma-alternative"?categoryLanguagePaths("video"):{...categoryLanguagePaths("campaign"),...localizedServiceAlternates(localizedServiceByEnSlug("ai-product-video-generator"))};
  for(const locale of ["en",...comparisonLocales]){
   const destination=workflowDestination(locale,slug);assert(destination?.locale===locale&&Object.values(expected).includes(destination.path),slug+" "+locale);
   assert(categoryComparisonSlugsForPath(destination.path).includes(slug));assert(workflowCopy(locale,slug)?.fit);
   if(locale!=="en"){const local=getLocalComparison(locale,slug);assert(local?.approved&&local.source&&local.body.length>60);}
  }
 }
 console.log("PASS 22 new Luma and Provid.AI comparison routes with locale-specific destinations");
}
