import assert from "node:assert/strict";
const base = process.argv[2] || "http://127.0.0.1:3135";
const origin = "https://www.crelavo.com";
const paths = ["en","tr","de","fr","zh","es","ar"].map(lang => ({
  lang, path:(lang === "en" ? "" : "/"+lang)+"/ecommerce-creative-packages"
}));
async function read(path) {
  const response=await fetch(new URL(path,base),{signal:AbortSignal.timeout(30000)});
  assert.equal(response.status,200,path);
  return response.text();
}
const map=await read("/sitemap.xml");
assert.ok((await read("/")).includes('href="/business"'));
for(const {lang,path} of paths){
  const html=await read(path);
  assert.ok(map.includes("<loc>"+origin+path+"</loc>"),"sitemap "+path);
  assert.ok(html.includes('rel="canonical" href="'+origin+path+'"'),"canonical "+path);
  assert.ok(html.includes('id="production-packages" lang="'+lang+'"'),"language "+path);
  assert.ok(html.includes('dir="rtl"') || lang!=="ar");
  assert.ok(html.includes('"@type":"OfferCatalog"'),"catalog "+path);
  for(const id of ["product-images","video-ads","monthly-content","brand-character"]){
    assert.ok(html.includes('id="'+id+'"'),id);
  }
  for(const item of ["Starter","Growth","Premium","Agency","950.40","1910.40","3350.40"]){
    assert.ok(html.includes(item),item+" "+path);
  }
  assert.ok(!html.includes("2500 USD"));
  for(const other of paths) assert.ok(html.includes('href="'+origin+other.path+'"'),other.path);
  assert.ok((await read("/business?lang="+lang)).includes('id="production-packages" lang="'+lang+'"'));
  console.log("PASS",path);
}
