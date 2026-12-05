const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
let configured=new Set();
const {buildMusicProviderRoute}=load("src/lib/music-provider-routing.ts",{"@/lib/providers/env":{hasProviderEnv:k=>configured.has(k),providerEnvNames:k=>[k+"_KEY"]}});
for(const [keys,primary] of [[[],"manual"],[["stableAudio"],"stable-audio"],[["stability"],"stable-audio"],[["mubert"],"mubert"],[["stableAudio","mubert"],"stable-audio"]]){
 configured=new Set(keys);
 const route=buildMusicProviderRoute();
 assert.equal(route.primary,primary);
 assert.equal(route.credentialConfigured,keys.length>0);
 assert.equal(route.ready,false);
 assert.equal(route.generationVerified,false);
 assert.equal(route.automaticFallbackAllowed,false);
}
console.log("PASS music readiness: credentials are not generation evidence, no automatic fallback");
