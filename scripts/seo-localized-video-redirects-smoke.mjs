import assert from "node:assert/strict";
import config from "../next.config.mjs";
const expected = {
  "tr": "yapay-zeka-video-uretici",
  "de": "ki-video-generator",
  "fr": "generateur-video-ia",
  "es": "generador-de-videos-ia",
  "pt": "gerador-de-video-ia",
  "it": "generatore-video-ia",
  "el": "dimiourgia-vinteo-ai",
  "ro": "generator-video-ai",
  "az": "suni-intellekt-video-generatoru"
};
const redirects = await config.redirects();
for (const [locale, slug] of Object.entries(expected)) {
  const source = "/" + locale + "/ai-video-generator";
  const destination = "/" + locale + "/" + slug;
  const matching = redirects.filter(rule => rule.source === source && !rule.has);
  assert.equal(matching.length, 1, source);
  assert.equal(matching[0].destination, destination, source);
  assert.equal(matching[0].permanent, true, source);
  assert.ok(!redirects.some(rule => rule.source === destination && !rule.has), destination + " must not redirect");
}
for (const locale of ["zh","ar","hi","nl"]) {
  assert.ok(!redirects.some(rule => rule.source === "/" + locale + "/ai-video-generator" && !rule.has), locale + " canonical must remain unchanged");
}
console.log("seo-localized-video-redirects-smoke: nine permanent locale-preserving redirects; four existing canonical paths untouched");
