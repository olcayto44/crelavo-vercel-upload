import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {normalizeBusinessRequest,businessRequestSummary} from "../src/lib/business-request.ts";
import {businessLocales,businessPath,businessLanguageLinks} from "../src/lib/business-locales.ts";
const valid={extraImages:10,extraVideos:2,extraSeconds:30,channels:["Instagram","Shopify","Instagram"],brandCharacter:true};
const result=normalizeBusinessRequest(valid);
assert.ok(result);assert.deepEqual(result.channels,["Instagram","Shopify"]);assert.match(businessRequestSummary(result),/Additional video seconds: 30/);
for(const change of [{extraImages:-1},{extraImages:1001},{extraVideos:1.5},{extraSeconds:3001},{channels:["arbitrary"]},{brandCharacter:"true"},{extraVideos:"2"}])assert.equal(normalizeBusinessRequest({...valid,...change}),null);
assert.equal(normalizeBusinessRequest(null),null);
assert.equal(new Set(businessLocales.map(businessPath)).size,5);
for(const locale of businessLocales){const path="src/app"+businessPath(locale)+"/page.tsx";assert.ok(existsSync(path),path)}
assert.equal(businessLanguageLinks["x-default"],businessPath("en"));
const contact=readFileSync("src/app/api/contact/route.ts","utf8");assert.ok(contact.includes("normalizeBusinessRequest(body.businessRequest)"));assert.ok(contact.includes("{businessRequest}"));
console.log("Business scope validation and five locale routes passed. No payment, email or AI calls were made.");
