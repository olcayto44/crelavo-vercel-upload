import assert from "node:assert/strict";
import {chromium} from "playwright";
const base=new URL(process.env.AUDIT_BASE_URL||"http://127.0.0.1:3000");
const locale=["","/tr","/de","/fr","/zh"],ids=["","/magi-2","/wan-2.2","/runway-gen4.5","/heygen"];
const sitemap=await (await fetch(new URL("/sitemap.xml",base))).text();
for(const l of locale)for(const id of ids){const path=l+"/models"+id;const res=await fetch(new URL(path,base),{redirect:"manual"});assert.equal(res.status,200,path);const html=await res.text();assert.ok(html.includes('data-model-page="'+(id.slice(1)||"catalog")+'"'),path);assert.ok(sitemap.includes("<loc>https://www.crelavo.com"+path+"</loc>"),"sitemap "+path)}
for(const [from,to] of [["/fr/models/elevenlabs","/fr/voix-off-ia"],["/tr/models/hailuo","/tr/yapay-zeka-video-uretici"],["/de/models/magi-2/api-pricing","/de/models/magi-2"],["/fr/models/magi-2/api-pricing","/fr/models/magi-2"],["/fr/models/magi-2/image-to-video","/fr/models/magi-2"],["/tr/models/minimax-image","/tr/yapay-zeka-gorsel-olusturucu"],["/fr/models/stability","/fr/generateur-image-ia"],["/de/models/magi-2/reference-to-video","/de/models/magi-2"],["/fr/models/openai-image","/fr/generateur-image-ia"],["/fr/models/minimax-image","/fr/generateur-image-ia"],["/zh/models/hailuo","/zh/ai-video-generator"],["/de/models/hailuo","/de/ki-video-generator"],["/de/models/minimax-image","/de/ki-bildgenerator"],["/zh/models/magi-2/prompt-guide","/zh/models/magi-2"],["/tr/models/magi-2/product-video","/tr/models/magi-2"],["/zh/models/stability","/zh/image"],["/zh/models/openai-image","/zh/image"],["/tr/models/magi-2/image-to-video","/tr/models/magi-2"]]){
  const r=await fetch(new URL(from,base),{redirect:"manual"});
  assert.equal(r.status,308,from);
  assert.equal(new URL(r.headers.get("location"),base).pathname,to,from);
  assert.ok(sitemap.includes("<loc>https://www.crelavo.com"+to+"</loc>"),to);
}
for(const [from,to] of [["/tr/models/magi2","/tr/models/magi-2"],["/de/models/runway","/de/models/runway-gen4.5"],["/en/models/heygen","/models/heygen"],...["","/tr","/de","/fr","/zh","/en"].flatMap(prefix=>[[prefix+"/models/wan",(prefix==="/en"?"":prefix)+"/models/wan-2.2"],[prefix+"/models/magi-2/text-to-video",(prefix==="/en"?"":prefix)+"/models/magi-2"]])]){const res=await fetch(new URL(from+"?utm_source=google",base),{redirect:"manual"});assert.ok([301,308].includes(res.status));const url=new URL(res.headers.get("location"),base);assert.equal(url.pathname,to);assert.equal(url.searchParams.get("utm_source"),"google")}
assert.ok(sitemap.includes("<loc>https://www.crelavo.com/tools/brand-files</loc>"),"brand files sitemap");
const browser=await chromium.launch({headless:true});try{const page=await browser.newPage();for(const path of ["/de/models/no-such-model","/tr/models/no-such-model","/crelavo-404-test-nonexistent","/__proto__"]){const res=await page.goto(new URL(path,base).href,{waitUntil:"domcontentloaded"});await page.locator('[data-crelavo-not-found="true"]').waitFor({timeout:15000});assert.ok(res.status()===404||await page.locator('meta[name="robots"][content*="noindex"]').count(),path)}}finally{await browser.close()}

assert.equal((await fetch(new URL("/api/admin/not-found-report",base))).status,403);
assert.equal((await fetch(new URL("/api/analytics/not-found",base),{method:"POST",headers:{"Content-Type":"application/json","Origin":"https://unrelated.invalid"},body:"{}"})).status,403);
console.log("PASS 25 model URLs, sitemap, permanent aliases, preserved UTM, unknown model 404, admin and tracking origin guards");
