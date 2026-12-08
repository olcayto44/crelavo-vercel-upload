import assert from "node:assert/strict";
const base=new URL(process.env.AUDIT_BASE_URL||"http://127.0.0.1:3000");
const locale=["","/tr","/de","/fr","/zh"],ids=["","/magi-2","/wan-2.2","/runway-gen4.5","/heygen"];
const sitemap=await (await fetch(new URL("/sitemap.xml",base))).text();
for(const l of locale)for(const id of ids){const path=l+"/models"+id;const res=await fetch(new URL(path,base),{redirect:"manual"});assert.equal(res.status,200,path);const html=await res.text();assert.ok(html.includes('data-model-page="'+(id.slice(1)||"catalog")+'"'),path);assert.ok(sitemap.includes("<loc>https://www.crelavo.com"+path+"</loc>"),"sitemap "+path)}
for(const [from,to] of [["/tr/models/magi2","/tr/models/magi-2"],["/de/models/runway","/de/models/runway-gen4.5"],["/en/models/heygen","/models/heygen"]]){const res=await fetch(new URL(from+"?utm_source=google",base),{redirect:"manual"});assert.ok([301,308].includes(res.status));const url=new URL(res.headers.get("location"),base);assert.equal(url.pathname,to);assert.equal(url.searchParams.get("utm_source"),"google")}
for(const path of ["/de/models/no-such-model","/tr/models/no-such-model","/crelavo-404-test-nonexistent","/__proto__"]){const res=await fetch(new URL(path,base),{redirect:"manual"});const html=await res.text();assert.ok(html.includes('data-crelavo-not-found="true"'),path);assert.ok(res.status===404||/noindex/i.test(html),path)}
assert.equal((await fetch(new URL("/api/admin/not-found-report",base))).status,403);
assert.equal((await fetch(new URL("/api/analytics/not-found",base),{method:"POST",headers:{"Content-Type":"application/json","Origin":"https://unrelated.invalid"},body:"{}"})).status,403);
console.log("PASS 25 model URLs, sitemap, permanent aliases, preserved UTM, unknown model 404, admin and tracking origin guards");
