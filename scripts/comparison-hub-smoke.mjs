import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {registerHooks} from "node:module";
registerHooks({resolve(specifier,context,nextResolve){try{return nextResolve(specifier,context)}catch(err){if(specifier.startsWith(".")&&!/\.[a-z]+$/i.test(specifier))return nextResolve(specifier+".ts",context);throw err}}});
const {hubLocales,hubLanguages,hubPath,hubEntries,hubCopy,hubCategoryLinks}=await import("../src/lib/comparison-hub.ts");
assert.equal(hubLocales.length,12);assert.equal(Object.keys(hubLanguages).length,13);
const source=readFileSync("src/app/sitemap.ts","utf8"), llms=readFileSync("public/llms.txt","utf8");
for(const locale of hubLocales){
 const entries=hubEntries(locale),path=hubPath(locale);
 assert.equal(entries.length,83,locale);assert.equal(new Set(entries.map(e=>e.path)).size,83);
 assert.equal(new Set(entries.map(e=>e.group)).size,4);
 assert.ok(entries.every(e=>e.path.startsWith(path+"/")&&e.title&&e.description),locale);
 assert.ok(hubCategoryLinks(locale).business&&hubCategoryLinks(locale).space,locale);
 assert.equal(hubLanguages[locale],"https://www.crelavo.com"+path);
 assert.ok(llms.includes(hubLanguages[locale]+")"));
 if(locale!=="en")assert.ok(readFileSync("src/app"+path+"/page.tsx","utf8").includes('hubMetadata("'+locale+'")'));
}
assert.equal(new Set(hubLocales.map(l=>hubCopy[l][0])).size,12);
assert.ok(source.includes("languageAlternates.set(hubPath(locale),hubLanguages)"));
console.log("comparison-hub-smoke: 12 reciprocal hubs; 83 unique destination links per locale; 996 total.");

