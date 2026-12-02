// Read-only release preflight. No test payment, provider request or database mutation.
import assert from "node:assert/strict";
const base=new URL(process.env.BUSINESS_PREVIEW_URL??"https://crelavo-dkj5itrow-olcaytoo44.vercel.app");
if(base.protocol!=="https:"||!/^crelavo-[a-z0-9]+-olcaytoo44\.vercel\.app$/.test(base.hostname)||base.port||base.username||base.password||base.pathname!=="/"||base.search||base.hash)throw Error("Use an explicit Crelavo preview deployment origin only.");
const secret=process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
const headers=secret?{"x-vercel-protection-bypass":secret}:{};
const get=path=>fetch(new URL(path,base),{headers,redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(20000)});
const checks=[];
for(const [prefix,lang] of [["","en"],["/tr","tr-TR"],["/de","de-DE"],["/fr","fr-FR"],["/zh","zh-Hans"]]){
 const path=prefix+"/ecommerce-creative-packages";
 const r=await get(path),html=await r.text();
 assert.equal(r.status,200,path+" must be accessible");
 assert.match(html,new RegExp('<html[^>]*lang="'+lang+'"'));
 assert.ok(html.includes('rel="canonical" href="https://www.crelavo.com'+path+'"'),path+" canonical");
 assert.match(html,/<meta name="robots" content="[^"]*noindex/);
 assert.ok(html.includes('id="business-gallery"')&&html.includes('id="package-comparison"'));
 checks.push({path,status:r.status,lang,result:"PASS"});
}
for(const route of ["held-queue","products","image-quote","video-history","allowances","brands","campaigns","free-brand-analysis"]){
 const path="/api/business/"+route,r=await get(path);
 // Confirm application JSON, not a Vercel protection 401 page.
 assert.equal(r.status,401,path+" must reject unauthenticated requests");
 assert.match(r.headers.get("content-type")??"",/application\/json/);
 const body=await r.json();assert.equal(typeof body.error,"string");
 checks.push({path,status:r.status,result:"PASS"});
}
console.table(checks);
console.log("PASS: public locale metadata and unauthenticated API boundaries only. Visual, authenticated, payment, provider and private delivery acceptance remain separate.");
