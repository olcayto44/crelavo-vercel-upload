import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { createRequire } from "node:module";
const {load}=createRequire(import.meta.url)("./studio-agent-test-loader.cjs");
const {categoryPublicPaths,categoryWorkspace,retiredCategoryIds,isRetiredCategory}=load("src/lib/category-public-routes.ts");
const {categoryLanguagePaths}=load("src/lib/category-global-content.ts");
const retiredPaths=new Set(retiredCategoryIds.flatMap(id=>Object.values(categoryLanguagePaths(id))));
const activeIds=Object.keys(categoryPublicPaths).filter(id=>!isRetiredCategory(id));
const {marketCategoryProfiles,marketCategoryTag}=load("src/lib/market-category-profiles.ts");const marketPaths=new Set(marketCategoryProfiles.map(p=>"/"+p.locale+"/"+p.slug));const allActivePaths=new Set(activeIds.flatMap(id=>Object.values(categoryLanguagePaths(id))));const activePaths=new Set([...allActivePaths].filter(path=>!marketPaths.has(path)));if(allActivePaths.size!==392||marketPaths.size!==232||marketPaths.size!==marketCategoryProfiles.length||[...marketPaths].some(path=>!allActivePaths.has(path)||retiredPaths.has(path)))throw Error("Unexpected expanded category scope");
if(retiredPaths.size!==25||activePaths.size!==160||activeIds.length!==32)throw Error("Unexpected category scope");
const base = new URL(process.env.AUDIT_BASE_URL || "http://127.0.0.1:3000");
const canonicalOrigin = "https://www.crelavo.com";
const out = "category-audit-results";
await mkdir(out, { recursive: true });
const xmlRes = await fetch(new URL("/sitemap.xml", base), {redirect:"manual"});
if (!xmlRes.ok) throw new Error("Sitemap HTTP "+xmlRes.status);
const xml = await xmlRes.text();
const {etsySellerPaths,etsySellerAlternates}=load("src/lib/etsy-seller-campaign.ts");
const blocks=[...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(m=>m[1]);
const entryPath=block=>new URL(block.match(/<loc>(.*?)<\/loc>/s)[1]).pathname;
const {businessLanguageLinks}=load("src/lib/business-locales.ts");
const {stagingLanguages}=load("src/lib/staging-public.ts");
for(const [name,alternates] of Object.entries({Business:Object.fromEntries(Object.entries(businessLanguageLinks).map(([tag,path])=>[tag,canonicalOrigin+path])),Space:stagingLanguages})){
 const urls=new Set(Object.values(alternates));
 if(urls.size!==12)throw Error("Expected twelve "+name+" locales");
 for(const url of urls){
  const matches=blocks.filter(block=>entryPath(block)===new URL(url).pathname);
  if(matches.length!==1)throw Error("Missing or duplicate "+name+" URL "+url);
  for(const [tag,alt] of Object.entries(alternates)){
   const links=[...matches[0].matchAll(/<xhtml:link\b[^>]*>/g)].map(m=>m[0]);
   if(!links.some(link=>link.includes('hreflang="'+tag+'"')&&link.includes('href="'+alt+'"')))throw Error("Missing "+name+" alternate "+tag+" on "+url);
  }
 }
}
console.log("PASS 24 Business and Space landing URLs and reciprocal sitemap alternates");
const groups=blocks.filter(block=>activePaths.has(entryPath(block)));
if(groups.length!==activePaths.size)throw Error("Expected "+activePaths.size+" base category sitemap entries; received "+groups.length);
for(const path of allActivePaths){
 const matches=blocks.filter(block=>entryPath(block)===path);
 if(matches.length!==1)throw Error("Missing or duplicate active category URL "+path);
}
const allSitemapPaths=new Set([...xml.matchAll(/<loc>(.*?)<\/loc>/gs)].map(m=>new URL(m[1]).pathname));
for(const path of retiredPaths)if(allSitemapPaths.has(path))throw Error("Retired category in sitemap: "+path);
const {seoSeeds,seoTarget}=load("src/lib/seo-market-research.ts");const seedLanguages=["tr","en","ar","zh","de","fr","es","pt","hi"];const keywordTargets=seedLanguages.flatMap(lang=>seoSeeds(lang).map(keyword=>({lang,keyword,path:seoTarget(keyword,lang)})));if(keywordTargets.length!==366||keywordTargets.some(r=>!r.path||!allSitemapPaths.has(r.path)||retiredPaths.has(r.path)))throw Error("Invalid keyword targets: "+JSON.stringify(keywordTargets.filter(r=>!r.path||!allSitemapPaths.has(r.path)||retiredPaths.has(r.path))));console.log("PASS "+keywordTargets.length+" keyword candidates mapped to "+new Set(keywordTargets.map(r=>r.path)).size+" canonical sitemap targets");
const paths = groups.map(g=>new URL(g.match(/<loc>(.*?)<\/loc>/s)[1]).pathname);
if(new Set(paths).size!==activePaths.size||paths.some(p=>!activePaths.has(p))) throw new Error("Duplicate or unexpected category URLs");
const expected = allActivePaths;
const sitemapImages=new Map(groups.map(g=>[new URL(g.match(/<loc>(.*?)<\/loc>/s)[1]).pathname,[...g.matchAll(/<image:loc>(.*?)<\/image:loc>/gs)].map(m=>m[1])]));
const allImageUrls=[...sitemapImages.values()].flat();
if(allImageUrls.length!==175||new Set(allImageUrls).size!==35)throw Error("Expected 175 active category image references and 35 unique assets");
const {pageLanguage}=load("src/lib/page-language.ts");const language=pageLanguage;
const tag = p=>language(p)==="en"?"en-US":language(p);
const browser = await chromium.launch({headless:true});
const context = await browser.newContext({viewport:{width:1440,height:900}});
const page = await context.newPage();
let pageErrors=[];page.on("pageerror",e=>pageErrors.push(String(e.message).slice(0,300)));
await context.addInitScript(()=>{window.__categoryPerf={lcp:null,cls:0};try{new PerformanceObserver(list=>{for(const entry of list.getEntries())window.__categoryPerf.lcp=entry.startTime}).observe({type:"largest-contentful-paint",buffered:true});new PerformanceObserver(list=>{for(const entry of list.getEntries())if(!entry.hadRecentInput)window.__categoryPerf.cls+=entry.value}).observe({type:"layout-shift",buffered:true})}catch{}});
const screenshotDir=out+"/screenshots";await mkdir(screenshotDir,{recursive:true});
const results=[], linkPaths=new Set(), byPath=new Map(), imageChecks=new Map();
try {
// Public catalog counts must agree with the actual cards at every breakpoint.
for(const width of [1440,768,390]){
 await page.setViewportSize({width,height:900});
 const response=await page.goto(new URL("/categories",base).href,{waitUntil:"domcontentloaded",timeout:30000});
 if(response?.status()!==200)throw Error("Catalog HTTP "+width);
 const catalog=page.locator("#category-catalog-v4"),cards=catalog.locator("a[data-category]");
 await catalog.waitFor({state:"visible"});
 if(await cards.count()!==32)throw Error("Catalog should have 32 active cards "+width);
 const actual=await catalog.locator('button[aria-pressed]').allTextContents();
 if(actual.map(x=>x.trim().replace(/\s+/g," ")).join("|")!=="All 32|Build 3|Create Media 9|Marketing & Growth 7|Avatars & Voice 5|Brand & Files 4|Special Video 4")throw Error("Incorrect category button counts "+JSON.stringify(actual));
 const size=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
 if(size.scroll>size.width+2)throw Error("Catalog horizontal overflow "+width);
 for(const [label,n] of [["Build 3",3],["Create Media 9",9],["Marketing & Growth 7",7],["Avatars & Voice 5",5],["Brand & Files 4",4],["Special Video 4",4],["All 32",32]]){
  await catalog.getByRole("button",{name:label,exact:true}).click();
  await catalog.locator('[aria-live="polite"]').filter({hasText:new RegExp("^"+n+" of 32 categories")}).waitFor({state:"visible",timeout:10000});
  if(await cards.count()!==n)throw Error("Category filter mismatch "+width+" "+label);
 }
 await catalog.getByRole("searchbox").fill("zzzzcrelavo-nonexistent");
 await catalog.getByRole("heading",{name:"No categories found"}).waitFor({state:"visible"});
 if(await cards.count()!==0)throw Error("Search empty state mismatch");
 await catalog.getByRole("button",{name:"Clear filters"}).click();
 await catalog.locator('[aria-live="polite"]').filter({hasText:"32 of 32 categories"}).waitFor({state:"visible"});
 if(await cards.count()!==32)throw Error("Catalog reset mismatch");
}
await page.setViewportSize({width:1440,height:900});
console.log("PASS catalog 32 active cards, 6 filter counts, search/reset and layout at desktop, tablet and mobile widths");
for(const path of ["/pricing","/tr/pricing"]){
 const response=await page.goto(new URL(path,base).href,{waitUntil:"domcontentloaded",timeout:30000});
 if(response?.status()!==200||!allSitemapPaths.has(path))throw Error("Pricing route absent "+path);
 const links=page.locator("header.site-main-nav .header-language-links a");
 if(await links.count()!==2||await page.locator('header.site-main-nav .header-language-links a[href="/pricing"]').count()!==1||await page.locator('header.site-main-nav .header-language-links a[href="/tr/pricing"]').count()!==1)throw Error("Pricing translation links incorrect "+path);
 const alt=await page.locator('link[rel="alternate"][hreflang]').evaluateAll(nodes=>Object.fromEntries(nodes.map(n=>[n.hreflang,n.href])));
 if(alt["en-US"]!==canonicalOrigin+"/pricing"||alt["tr-TR"]!==canonicalOrigin+"/tr/pricing")throw Error("Pricing reciprocal alternates absent "+path);
}
console.log("PASS English/Turkish equivalent pricing links and sitemap routes");
const {expansionLocales,expansionPath}=load("src/lib/category-expansion-copy.ts");
const {spaceHeaderText}=load("src/lib/space-design-header-copy.ts");
const headerMobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const mobileHeaderPage=await headerMobile.newPage();
try{
 for(const locale of expansionLocales)for(const category of ["business","space"]){
  const path=expansionPath(locale,category);
  for(const target of [page,mobileHeaderPage]){
   const response=await target.goto(new URL(path,base).href,{waitUntil:"domcontentloaded",timeout:30000});
   if(response?.status()!==200)throw Error("Expansion header HTTP "+path);
   const mobile=target===mobileHeaderPage;
   const header=target.locator(mobile?"#crelavo-mobile-header":"header.site-main-nav");
   const select=header.locator("[data-space-language] select");
   await select.waitFor({state:"visible"});
   if(await select.inputValue()!==locale||await select.locator("option").count()!==12)throw Error("Incorrect category language selector "+path);
   const anchor=category==="business"?"#production-packages":"#space-packages";
   if(await target.locator(anchor).count()!==1)throw Error("Missing package section "+path);
   if(mobile){
    await header.getByRole("button",{name:spaceHeaderText(locale,"openMenu")}).click();
    const drawer=target.locator("#crelavo-mobile-menu");
    await drawer.waitFor({state:"visible"});
    if(await drawer.locator('a[href="'+anchor+'"]').count()!==1||await drawer.getByRole("link",{name:spaceHeaderText(locale,"create"),exact:true}).count()!==1)throw Error("Incorrect mobile category navigation "+path);
    await drawer.getByRole("button",{name:spaceHeaderText(locale,"closeMenu")}).click();
   }else if(await header.getByRole("link",{name:spaceHeaderText(locale,"create"),exact:true}).count()!==1||await header.locator('a[href$="'+anchor+'"]').count()!==1)throw Error("Incorrect desktop category navigation "+path);
  }
 }
 console.log("PASS 10 expanded Business/Space pages: desktop and mobile language and package navigation");
}finally{await headerMobile.close();}
const {seoIntentGuides}=load("src/lib/seo-intent-guides.ts");
if(Object.keys(seoIntentGuides).length!==35)throw Error("Unexpected search intent guide scope");
for(const [path,guide] of Object.entries(seoIntentGuides)){
 if(!guide.title.trim()||!guide.intro.trim()||guide.steps.length!==3||guide.steps.some(([heading,body])=>!heading.trim()||!body.trim()))throw Error("Incomplete editorial guide "+path);
 if(new Set(guide.links.map(([,url])=>url)).size!==guide.links.length||guide.links.some(([label,url])=>!label.trim()||url===path||!url.startsWith("/")))throw Error("Duplicate, self or external guide link "+path);
}
for(const [path,guide] of Object.entries(seoIntentGuides)){
 if(!allSitemapPaths.has(path)||guide.links.some(([,url])=>!allSitemapPaths.has(url)||retiredPaths.has(url)))throw Error("Noncanonical guide target "+path);
 const response=await page.goto(new URL(path,base).href,{waitUntil:"domcontentloaded",timeout:30000});
 if(response?.status()!==200)throw Error("Guide page HTTP "+path);
 const section=page.locator("[data-seo-intent-guide]");
 if(await section.count()!==1||await section.getAttribute("data-seo-intent-guide")!==path||await section.locator("h2").innerText()!==guide.title||await section.locator("h3").count()!==3)throw Error("Guide not rendered "+path);
 const hrefs=await section.locator("a[href]").evaluateAll(links=>links.map(link=>link.getAttribute("href")));
 if(guide.links.some(([,url])=>!hrefs.includes(url)))throw Error("Missing guide link "+path);
}
console.log("PASS "+Object.keys(seoIntentGuides).length+" rendered multilingual guides and canonical internal links");
const seoMobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:"Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"});
const seoMobilePage=await seoMobile.newPage();
const seoPriority=["/etsy-sellers","/tr/etsy-saticilari","/","/tr/cubuk-adam-animasyonu","/ai-video-generator","/tr/yapay-zeka-video-uretici","/products/ai-product-photography","/tr/yapay-zeka-urun-fotografi","/ai-product-video-generator","/products/video-tools","/products/avatar","/products/lip-sync","/ai-website-builder","/zh/ai-video-generator","/ar/text-to-video","/alternatives/best-ecommerce-video-creation-tools","/alternatives/best-ai-product-video-generators","/ai-website-builder-for-ecommerce"];
async function seoEvidence(p,path){const response=await p.goto(new URL(path,base).href,{waitUntil:"domcontentloaded",timeout:30000});if(response?.status()!==200)throw Error("SEO device page HTTP "+path);await p.locator('link[rel="canonical"]').waitFor({state:"attached",timeout:10000});return p.evaluate(()=>({title:document.title,canonical:document.querySelector('link[rel="canonical"]')?.href,description:document.querySelector('meta[name="description"]')?.content,robots:document.querySelector('meta[name="robots"]')?.content??"",lang:document.documentElement.lang,h1:[...document.querySelectorAll("h1")].map(x=>x.textContent.trim()),width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));}
const seoDeviceRows=[];
try{for(const path of seoPriority){if(!allSitemapPaths.has(path))throw Error("Priority page not in sitemap "+path);const [pc,mobile]=await Promise.all([seoEvidence(page,path),seoEvidence(seoMobilePage,path)]);const issues=[];for(const k of ["title","canonical","description","robots","lang","h1"])if(JSON.stringify(pc[k])!==JSON.stringify(mobile[k]))issues.push("device metadata mismatch "+k);if(!pc.title||!pc.description||pc.canonical!==canonicalOrigin+path||/noindex/i.test(pc.robots)||pc.h1.length!==1)issues.push("missing primary SEO metadata");if(pc.scroll>pc.width+2||mobile.scroll>mobile.width+2)issues.push("horizontal overflow");seoDeviceRows.push({path,pc,mobile,issues});}await writeFile(out+"/seo-device-parity.json",JSON.stringify(seoDeviceRows,null,2));const failures=seoDeviceRows.filter(r=>r.issues.length);if(failures.length)throw Error("Priority mobile/PC SEO parity: "+JSON.stringify(failures.map(r=>({path:r.path,issues:r.issues}))));console.log("PASS 18 priority landing pages: independent mobile user agent and desktop metadata, H1 and layout parity");}finally{await seoMobile.close();}

for(const path of retiredPaths){const response=await page.goto(new URL(path,base).href,{waitUntil:"domcontentloaded",timeout:30000});if(response?.status()!==200)throw Error("Retired legacy page unavailable: "+path);const robots=await page.locator('meta[name="robots"]').first().getAttribute("content",{timeout:10000});if(!/\bnoindex\b/i.test(robots||""))throw Error("Retired page still indexable: "+path);if(await page.locator('link[rel="alternate"][hreflang]').count())throw Error("Retired page advertises alternate URLs: "+path);}
console.log("PASS 25 retired pages noindex and excluded from sitemap");
const {localizedServiceProfiles,localizedServiceAlternates}=load("src/lib/localized-service-profiles.ts");for(const profile of localizedServiceProfiles){const alternates=localizedServiceAlternates(profile);for(const [tag,path] of Object.entries(alternates)){if(!allSitemapPaths.has(path))throw Error("Missing localized service sitemap URL "+path);const response=await page.goto(new URL(path,base).href,{waitUntil:"domcontentloaded",timeout:30000});if(response?.status()!==200)throw Error("Localized service HTTP "+path);const raw=await response.text(),serverLang=raw.match(/<html[^>]*\blang="([^"]+)"/i)?.[1],expectedLang=tag==="en-US"?"en":tag;if(serverLang!==expectedLang)throw Error("Localized service SSR language mismatch "+path+": "+serverLang+" expected "+expectedLang);await page.locator('link[rel="canonical"]').waitFor({state:"attached",timeout:10000});const actual=await page.evaluate(()=>({lang:document.documentElement.lang,canonical:document.querySelector('link[rel="canonical"]')?.href,robots:document.querySelector('meta[name="robots"]')?.content,alternates:Object.fromEntries([...document.querySelectorAll('link[rel="alternate"][hreflang]')].map(x=>[x.hreflang,x.href])),dir:document.querySelector("main")?.dir,h1:document.querySelectorAll("main h1").length}));if(actual.canonical!==canonicalOrigin+path||actual.lang!==(tag==="en-US"?"en":tag)||/noindex/i.test(actual.robots||"")||actual.h1!==1||(tag==="ar"&&actual.dir!=="rtl"))throw Error("Localized service metadata mismatch "+path+" "+JSON.stringify(actual));for(const [other,target] of Object.entries(alternates))if(actual.alternates[other]!==canonicalOrigin+target)throw Error("Nonreciprocal service alternate "+path+" "+other);}}console.log("PASS forty-three localized service pages and reciprocal metadata across nine languages");
for(const [locale,path] of Object.entries(etsySellerPaths)){if(!allSitemapPaths.has(path))throw Error("Missing Etsy seller landing "+path);const response=await page.goto(new URL(path,base).href,{waitUntil:"domcontentloaded",timeout:30000});if(response?.status()!==200)throw Error("Etsy seller HTTP "+path);const actual=await page.evaluate(()=>({canonical:document.querySelector('link[rel="canonical"]')?.href,lang:document.documentElement.lang,robots:document.querySelector('meta[name="robots"]')?.content,h1:document.querySelectorAll("main h1").length,links:[...document.querySelectorAll("main a[href]")].map(x=>x.getAttribute("href")),alt:Object.fromEntries([...document.querySelectorAll('link[rel="alternate"][hreflang]')].map(x=>[x.hreflang,x.href]))}));if(actual.canonical!==canonicalOrigin+path||actual.lang!==(locale==="tr"?"tr-TR":"en")||actual.h1!==1||/noindex/i.test(actual.robots||"")||!["image","video","brand-kit"].every(id=>actual.links.some(x=>x?.startsWith("/dashboard/studio/"+id+"?"))))throw Error("Etsy seller metadata or production links "+path);for(const [tag,target] of Object.entries(etsySellerAlternates))if(actual.alt[tag]!==canonicalOrigin+target)throw Error("Etsy alternate mismatch "+path+" "+tag);}
console.log("PASS two Etsy seller landing pages, reciprocal locale metadata and production CTA routes");
for(const p of marketCategoryProfiles){const path="/"+p.locale+"/"+p.slug,tag=marketCategoryTag(p.locale),expectedLinks=categoryLanguagePaths(p.id);if(!allSitemapPaths.has(path))throw Error("Missing market category "+path);const response=await page.goto(new URL(path,base).href,{waitUntil:"domcontentloaded",timeout:30000});if(response?.status()!==200)throw Error("Market category HTTP "+path);const raw=await response.text();if(raw.match(/<html[^>]*\blang="([^"]+)"/i)?.[1]!==tag)throw Error("Market category SSR language "+path);await page.locator('link[rel="canonical"]').waitFor({state:"attached",timeout:10000});const actual=await page.evaluate(()=>({canonical:document.querySelector('link[rel="canonical"]')?.href,robots:document.querySelector('meta[name="robots"]')?.content,alt:Object.fromEntries([...document.querySelectorAll('link[rel="alternate"][hreflang]')].map(x=>[x.hreflang,x.href])),dir:document.querySelector("main")?.dir,h1:document.querySelectorAll("main h1").length,links:[...document.querySelectorAll("main a[href]")].map(a=>a.getAttribute("href"))}));const expectedCta=p.id==="community_showcase"?"/community-showcase":categoryWorkspace(p.id);if(actual.canonical!==canonicalOrigin+path||/noindex/i.test(actual.robots||"")||actual.h1!==1||!actual.links.includes(expectedCta)||(p.locale==="ar"&&actual.dir!=="rtl"))throw Error("Market category metadata mismatch "+path+" "+JSON.stringify(actual));for(const [tag,target] of Object.entries(expectedLinks))if(actual.alt[tag]!==canonicalOrigin+target)throw Error("Market category alternate mismatch "+path+" "+tag);byPath.set(path,actual.alt);}console.log("PASS "+marketPaths.size+" market category routes, SSR language and alternate metadata");
for(const path of paths){
 const issues=[]; pageErrors=[]; let item={path,issues};
 try{
  const start=performance.now();
  await page.setViewportSize({width:1440,height:900});
  const res=await page.goto(new URL(path,base).href,{waitUntil:"domcontentloaded",timeout:30000});
  item.http=res?.status();item.navigationMs=Math.round(performance.now()-start);
  if(item.http!==200)issues.push("HTTP "+item.http);
  if(new URL(page.url()).pathname!==path)issues.push("Unexpected redirect");
  const raw=await res.text();
  const serverLang=raw.match(/<html[^>]*\blang="([^"]+)"/i)?.[1];
  if(serverLang!==language(path))issues.push("SSR lang: "+serverLang);
  await page.locator('link[rel="canonical"]').waitFor({state:"attached",timeout:10000});
  const dom=await page.evaluate(()=>{
   const main=document.querySelector("main[data-category-detail]")||document.querySelector("main");
   const alt=Object.fromEntries([...document.querySelectorAll('link[rel="alternate"][hreflang]')].map(a=>[a.hreflang,a.href]));
   const schemas=[...document.querySelectorAll('script[type="application/ld+json"]')].map(s=>{try{return JSON.parse(s.textContent)}catch{return null}});
   return {recovery:document.body.innerText.includes("This page needs to reload"),category:main?.getAttribute("data-category-detail"),lang:document.documentElement.lang,title:document.title,h1:[...(main?.querySelectorAll("h1")||[])].map(e=>e.textContent.trim()),h2:main?.querySelectorAll("h2").length||0,h3:main?.querySelectorAll("h3").length||0,description:document.querySelector('meta[name="description"]')?.content||"",canonical:document.querySelector('link[rel="canonical"]')?.href||"",robots:document.querySelector('meta[name="robots"]')?.content||"",alt,schemas,links:[...(main?.querySelectorAll("a[href]")||[])].map(a=>a.getAttribute("href")),images:[...(main?.querySelectorAll("img")||[])].map(i=>({src:i.getAttribute("src"),alt:i.getAttribute("alt")})),textLength:main?.innerText.length||0};
  });
  item.title=dom.title;item.h1=dom.h1;item.h2=dom.h2;item.h3=dom.h3;item.description=dom.description;item.imageCount=dom.images.length;item.textLength=dom.textLength;
  if(dom.recovery||!dom.category)issues.push("Missing category shell or global recovery screen");
  if(dom.lang!==language(path))issues.push("DOM lang "+dom.lang);
  if(!dom.title||dom.h1.length!==1||!dom.h1[0])issues.push("Missing title or single H1");
  if(!dom.h2)issues.push("Missing H2"); // H3 is optional where there are no subsections.
  if(!dom.description)issues.push("Missing description");
  const studioLinks=dom.links.filter(href=>/^\/dashboard\/studio\/[a-z0-9-]+(?:\?|$)/.test(href));
  if(!studioLinks.length)issues.push("Missing clean Studio CTA");
  item.studioLinks=studioLinks;
  const languageLinks=await page.locator("main a[hreflang]").evaluateAll(nodes=>nodes.map(a=>({tag:a.hreflang,href:a.getAttribute("href")})));
  for(const l of Object.keys(dom.alt).filter(l=>l!=="x-default")){if(l===tag(path))continue;const target=dom.alt[l];if(target&&!languageLinks.some(a=>a.tag===l&&new URL(a.href,base).pathname===new URL(target).pathname))issues.push("Missing visible language link "+l);}
  item.languageLinks=languageLinks;
  if(dom.canonical!==canonicalOrigin+path)issues.push("Wrong canonical");
  if(/noindex/i.test(dom.robots))issues.push("Unexpected noindex");
  for(const l of ["en-US","tr-TR","de-DE","fr-FR","zh-Hans","x-default"]) {
    if(!dom.alt[l])issues.push("Missing hreflang "+l);
    else if(new URL(dom.alt[l]).origin!==canonicalOrigin||!expected.has(new URL(dom.alt[l]).pathname))issues.push("Unknown hreflang "+l);
  }
  if(dom.alt[tag(path)]!==canonicalOrigin+path)issues.push("Missing self hreflang");
  if(!dom.schemas.length||dom.schemas.some(s=>!s))issues.push("Invalid or missing JSON-LD");
  const entities=dom.schemas.flatMap(s=>s?.["@graph"]||[s]).filter(Boolean);
  if(!entities.some(e=>e["@type"]==="WebPage"||e["@type"]==="SoftwareApplication"||e["@type"]==="Service"))issues.push("Missing page entity");
  for(const entity of entities){if(entity["@type"]==="WebPage"&&entity.url&&entity.url!==canonicalOrigin+path)issues.push("Schema URL mismatch");if(entity["@type"]==="BreadcrumbList"&&(!Array.isArray(entity.itemListElement)||entity.itemListElement.some((e,i)=>e.position!==i+1||!e.name||!e.item)))issues.push("Invalid breadcrumb positions or items");}
  if(dom.images.some(i=>i.alt===null))issues.push("Missing image alt");
  // Validate first-party category artwork without relying on third-party showcase CDN availability.
  const localArt=new Set();
  const collectArt=(value)=>{if(typeof value!=="string"||!value)return;try{let u=new URL(value,base);if(u.origin===base.origin&&u.pathname==="/_next/image"){const original=u.searchParams.get("url");if(!original)return;u=new URL(original,base);}if((u.origin===base.origin||u.origin===canonicalOrigin)&&/^\/(category-art|showcase)\/.*\.(webp|png|jpe?g|avif)$/i.test(u.pathname))localArt.add(u.pathname);}catch{}};
  for(const i of dom.images)collectArt(i.src);
  for(const entity of entities)if(entity["@type"]==="ImageObject"){collectArt(entity.contentUrl);collectArt(entity.url);}
  // Require sitemap image URLs to be canonical, present on the corresponding
  // page, and matched to a meaningful alt description; reject phantom entries.
  const advertisedImages=sitemapImages.get(path)||[];
  const schemaImages=entities.filter(e=>e["@type"]==="ImageObject").map(e=>e.contentUrl||e.url).filter(Boolean);
  item.sitemapImages=advertisedImages;
  for(const url of advertisedImages){
    const u=new URL(url);
    if(u.origin!==canonicalOrigin||!localArt.has(u.pathname))issues.push("Sitemap artwork not present on page "+url);
    const matchingImage=dom.images.find(i=>{try{const source=new URL(i.src||"",base);return (source.pathname==="/_next/image"?new URL(source.searchParams.get("url")||"",base).pathname:source.pathname)===u.pathname}catch{return false}});
    if(!matchingImage?.alt?.trim())issues.push("Sitemap artwork lacks visible descriptive ALT "+url);
  }
  for(const url of schemaImages){try{const u=new URL(url);if(u.origin===canonicalOrigin&&localArt.has(u.pathname)&&!advertisedImages.includes(url))issues.push("Page artwork missing from image sitemap "+url)}catch{}}
  if(advertisedImages.length!==(dom.category==="website"?4:1))issues.push("Missing or unexpected category image sitemap entries");
  item.localArtwork=[];
  for(const src of localArt){if(!imageChecks.has(src)){try{const r=await context.request.get(new URL(src,base).href,{timeout:15000,maxRedirects:0});imageChecks.set(src,{status:r.status(),type:r.headers()["content-type"]||""});}catch(e){imageChecks.set(src,{error:String(e)});}}const check=imageChecks.get(src);item.localArtwork.push({src,...check});if(check.status!==200||!check.type?.startsWith("image/"))issues.push("Invalid category artwork "+src);}

  for(const l of dom.links){const u=new URL(l,base);if(u.origin===base.origin||u.origin===canonicalOrigin){if(!u.pathname.startsWith("/api/")&&!u.pathname.startsWith("/admin"))linkPaths.add(u.pathname+u.search);}}
  byPath.set(path,dom.alt);
  await page.waitForLoadState("load",{timeout:15000});
  await page.evaluate(()=>document.fonts.ready);
  // Decode every advertised image using the actual browser, including optimized Next.js images.
  const decodedArtwork=await page.locator("main img").evaluateAll(async (nodes, advertised)=>{
    const wanted=new Set(advertised.map(u=>new URL(u).pathname));
    const matched=nodes.flatMap(i=>{try{const src=new URL(i.getAttribute("src")||"",location.href);const pathname=src.pathname==="/_next/image"?new URL(src.searchParams.get("url")||"",location.href).pathname:src.pathname;return wanted.has(pathname)?[{i,pathname}]:[];}catch{return [];}});
    return Promise.all(matched.map(async ({i,pathname})=>{i.loading="eager";let decoded=false;try{await Promise.race([i.decode(),new Promise((_,reject)=>setTimeout(()=>reject(new Error("decode timeout")),10000))]);decoded=true;}catch{}return {pathname,decoded,width:i.naturalWidth,height:i.naturalHeight};}));
  },advertisedImages);
  item.decodedArtwork=decodedArtwork;
  for(const url of advertisedImages){const p=new URL(url).pathname;if(!decodedArtwork.some(i=>i.pathname===p&&i.decoded&&i.width>0&&i.height>0))issues.push("Browser failed to decode category artwork "+p);}
  // Require category hero metadata to match the page's primary image.
  const hero=advertisedImages[0];
  const og=await page.locator('meta[property="og:image"]').first().getAttribute("content").catch(()=>null);
  if(!hero||og!==hero)issues.push("Category Open Graph hero mismatch");
  if(!schemaImages.includes(hero))issues.push("Category hero ImageObject mismatch");
  // Website Builder now has four approved, committed assets. Require all four
  // in each locale, and decode the actual browser images (including lazy cards).
  if(dom.category==="website"||["/ai-website-builder","/tr/yapay-zeka-web-sitesi-olusturucu","/de/ki-website-builder","/fr/createur-site-web-ia","/zh/ai-website-builder"].includes(path)){
    const required=["website-builder-hero.webp","business-website-concept.webp","online-store-concept.webp","creative-portfolio-concept.webp"];
    const artwork=await page.locator('main img').evaluateAll(async imgs=>{
      const selected=imgs.filter(i=>decodeURIComponent(i.getAttribute("src")||"").includes("/category-art/website/"));
      return Promise.all(selected.map(async i=>{i.loading="eager";let decoded=false;try{await Promise.race([i.decode(),new Promise((_,reject)=>setTimeout(()=>reject(new Error("Image decode timeout")),10000))]);decoded=true;}catch{}return {src:decodeURIComponent(i.getAttribute("src")||""),alt:i.alt,width:i.naturalWidth,height:i.naturalHeight,decoded};}));
    });
    item.websiteArtwork=artwork;
    for(const file of required){const matches=artwork.filter(i=>i.src.includes("/category-art/website/"+file));if(matches.length!==1||!matches[0].decoded||!matches[0].width||!matches[0].height||!matches[0].alt.trim())issues.push("Missing or undecodable Website Builder artwork "+file);}
    const og=await page.locator('meta[property="og:image"]').getAttribute("content");
    if(og!==canonicalOrigin+"/category-art/website/website-builder-hero.webp")issues.push("Missing Website Builder Open Graph artwork");
    if(!entities.some(e=>e["@type"]==="ImageObject"&&(e.contentUrl===canonicalOrigin+"/category-art/website/website-builder-hero.webp"||e.url===canonicalOrigin+"/category-art/website/website-builder-hero.webp")))issues.push("Missing Website Builder ImageObject");
  }

  item.labMetrics=await page.evaluate(()=>{const nav=performance.getEntriesByType("navigation")[0];return {ttfbMs:nav?Math.round(nav.responseStart):null,lcpMs:window.__categoryPerf?.lcp??null,cls:window.__categoryPerf?.cls??null,transferBytes:performance.getEntriesByType("resource").reduce((n,r)=>n+r.transferSize,0)}});
  item.viewport=[];
  for(const width of [1440,768,390]){
    await page.setViewportSize({width,height:900});
    const size=await page.evaluate(()=>{const width=document.documentElement.clientWidth,scroll=document.documentElement.scrollWidth;const offenders=scroll>width+2?[...document.querySelectorAll("body *")].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.right>width+2&&getComputedStyle(e).position!=="fixed"}).slice(0,12).map(e=>({tag:e.tagName,cls:String(e.className).slice(0,160),right:Math.round(e.getBoundingClientRect().right)})):[];return {scroll,width,main:document.querySelector("main")?.getBoundingClientRect().width||0,offenders};});
    item.viewport.push({width,...size});
    if(size.scroll>size.width+2)issues.push("Horizontal overflow "+width);
    if(path==="/ai-website-builder"||path==="/tr/yapay-zeka-web-sitesi-olusturucu"||path==="/de/ki-website-builder"||path==="/fr/createur-site-web-ia"||path==="/zh/ai-website-builder"||issues.length)await page.screenshot({path:screenshotDir+"/"+path.replace(/[^a-z0-9-]/g,"_")+"-"+width+".png",animations:"disabled",timeout:10000});
  }
 }catch(e){issues.push(String(e));}
 item.pageErrors=[...pageErrors];if(pageErrors.length)issues.push("Client exception: "+pageErrors[0]);
 results.push(item);
 console.log(path,issues.length?"FAIL "+issues.join("; "):"PASS");
}
for(const item of results){const links=byPath.get(item.path)||{};for(const [key,value] of Object.entries(links)){if(key==="x-default")continue;const target=byPath.get(new URL(value).pathname);if(!target||target[tag(item.path)]!==canonicalOrigin+item.path)item.issues.push("Nonreciprocal "+key);}}
const linkResults=[]; const studioResults=[];
for(const path of [...linkPaths].filter(p=>p.startsWith("/dashboard/studio/"))){
 try{const r=await context.request.get(new URL(path,base).href,{timeout:15000,maxRedirects:0});studioResults.push({path,status:r.status(),location:r.headers().location||null});}catch(e){studioResults.push({path,error:String(e)});}
}
for(const path of [...linkPaths].filter(p=>!expected.has(p)&&!p.startsWith("/dashboard/"))){
 try{const r=await context.request.get(new URL(path,base).href,{timeout:15000,maxRedirects:5});linkResults.push({path,status:r.status()});}catch(e){linkResults.push({path,error:String(e)});}
}
const duplicates=(key)=>Object.entries(results.reduce((acc,x)=>{const v=JSON.stringify(x[key]);(acc[v]??=[]).push(x.path);return acc;},{})).filter(([v,p])=>v!=="undefined"&&p.length>1).map(([value,paths])=>({value,paths}));
// Public Studio preview routes should not redirect guests into checkout.
const dashboardResult = await (async()=>{
 try {
  const res=await page.goto(new URL("/dashboard",base).href,{waitUntil:"domcontentloaded",timeout:30000});
  const final=new URL(page.url());
  const allowed=final.origin===base.origin&&(final.pathname==="/dashboard"||final.pathname==="/auth/login");
  const login=await page.getByRole("dialog",{name:"Sign in to Crelavo"}).isVisible().catch(()=>false);
  return {status:res?.status(),path:final.pathname,sameOrigin:final.origin===base.origin,loginDialogVisible:login,ok:allowed&&res?.status()===200&&(final.pathname==="/auth/login"||login)};
 }catch(e){return {ok:false,error:String(e)};}
})();
const websiteArtworkPages=results.filter(x=>Array.isArray(x.websiteArtwork));const websiteArtworkValid=websiteArtworkPages.length===5&&websiteArtworkPages.every(x=>x.websiteArtwork.length===4&&x.websiteArtwork.every(i=>i.decoded&&i.width>0&&i.height>0&&i.alt.trim()));
const failedStudioRoutes=studioResults.filter(s=>s.error||s.status!==200);
const observedStudios=new Set(studioResults.map(s=>new URL(s.path,base).pathname));
const studioCountValid=observedStudios.size===activeIds.length&&activeIds.every(id=>observedStudios.has(categoryWorkspace(id)));
const report={total:results.length,passed:results.filter(x=>!x.issues.length).length,failed:results.filter(x=>x.issues.length).length,duplicateTitles:duplicates("title"),duplicateDescriptions:duplicates("description"),brokenPublicLinks:linkResults.filter(x=>x.error||x.status>=400),linkResults,studioResults,failedStudioRoutes,dashboardResult,studioCountValid,websiteArtworkValid,results,limitations:"Lab LCP/CLS/TTFB are single-run local Chromium observations, not field Core Web Vitals or INP. Authenticated Studio workflows, native translation review and measured keyword volume require separate verification."};
await writeFile(out+"/report.json",JSON.stringify(report,null,2));
console.log(JSON.stringify({total:report.total,passed:report.passed,failed:report.failed,brokenPublicLinks:report.brokenPublicLinks,duplicateTitles:report.duplicateTitles,duplicateDescriptions:report.duplicateDescriptions,failedStudioRoutes:report.failedStudioRoutes,dashboardResult:report.dashboardResult,studioCountValid,websiteArtworkValid}));
if(report.failed||report.brokenPublicLinks.length||report.duplicateTitles.length||report.duplicateDescriptions.length||failedStudioRoutes.length||!dashboardResult.ok||!studioCountValid||!websiteArtworkValid)process.exitCode=1;
const adminPaths=["/admin","/admin/live","/admin/analytics","/admin/turkey-traffic","/admin/users","/admin/finance","/admin/credits","/admin/packages","/admin/billing","/admin/studio-reconciliation","/admin/partners","/admin/productions","/admin/studio-capabilities","/admin/production-tariffs","/admin/studio","/admin/production-qa","/admin/assistant","/admin/blog","/admin/showcase-videos","/admin/hero","/admin/sample-videos","/admin/site-content","/admin/categories","/admin/service-pages","/admin/faqs","/admin/branding","/admin/appearance","/admin/seo","/admin/seo-workbench","/admin/ads","/admin/ads-roas","/admin/google-ads-validation","/admin/growth","/admin/inbox","/admin/email","/admin/providers","/admin/api-services","/admin/api-guard","/admin/connections","/admin/security-fraud","/admin/monitoring","/admin/backup","/admin/b2b-growth","/admin/business","/admin/video-edit-quality","/admin/customer-reviews","/admin/final-api-checklist"];
if(["localhost","127.0.0.1"].includes(base.hostname)){
 const client=await browser.newContext();
 try{
 for(const path of adminPaths){
 const response=await client.request.get(new URL(path,base).href,{timeout:15000});
 if(!response.ok())throw Error("Admin route "+path+" HTTP "+response.status());
 await response.dispose();
 }
 console.log("PASS admin routes without credentials: "+adminPaths.length);
 }finally{await client.close()}
}
}finally{await browser.close();}
