// Production Website billing is disabled unless every deployment gate is explicit.
const assert=require('node:assert/strict');
const {load}=require('./studio-agent-test-loader.cjs');
let databaseReads=0,ownerLookup=0;const ownerRecord={email:'owner@example.test',email_confirmed_at:'2026-11-29T00:00:00Z'};
const {websitePaidProductionEnabled,websitePaidCanaryAllowed,websiteOwnerAcceptanceEnabled,websitePaidLiveAccountAllowed,executePaidWebsiteProduction}=load('src/lib/assistant-work/website-paid-production.ts',{
 '@/lib/supabase':{supabaseAdmin:()=>{databaseReads++;return {auth:{admin:{getUserById:async()=>{ownerLookup++;return {data:{user:ownerRecord},error:null};}}}};}},
 '@/lib/crelavo/categoryCatalog':{getCategory:()=>({packs:[]})},
 '../website-engine':{websitePageManifest:()=>{throw Error('page_manifest_must_not_run_when_disabled');}},
 './website-paid-ai':{preparePaidWebsiteAI:()=>{throw Error('provider_must_not_be_called_when_disabled');},generatePaidWebsiteArtifact:()=>{throw Error('provider_must_not_be_called_when_disabled');}},
 './website-credit-ledger':{createWebsiteCreditLedger:()=>{throw Error('ledger_must_not_be_created_when_disabled');}},
 './website-atomic-runner':{runIsolatedWebsiteGeneration:()=>{throw Error('production_must_not_run_when_disabled');}},
 './website-brief':{websitePlanHash:()=>'',normalizeAssistantWebsiteBrief:()=>({}),missingWebsiteBrief:()=>[],unsupportedWebsiteScope:()=>[]},
});
const base={VERCEL_ENV:'production',CRELAVO_WEBSITE_ATOMIC_PAID_ENABLED:'true',CRELAVO_WEBSITE_COMMERCIAL_ACCEPTED:'true',
 SUPABASE_SERVICE_ROLE_KEY:'test-server-secret',NEXT_PUBLIC_SUPABASE_URL:'https://yahegfagwxvixjnybkaw.supabase.co'};
assert.equal(websitePaidProductionEnabled(base),true);
const {websiteHasAdminPackage,websiteDeliveryVersionMatches}=load('src/lib/website-customer-delivery.ts');const output={websiteDesignVersion:3,websiteCMSVersion:2,websiteAssistant:{packId:'website_basic_admin'},plan:{approvedIndustryScope:{sector:'custom',extraModules:[]}}};assert.equal(websiteHasAdminPackage(output),true);assert.equal(websiteHasAdminPackage({...output,websiteAssistant:{packId:'business_website'}}),false);assert.equal(websiteDeliveryVersionMatches(output,new URLSearchParams('version=3&cmsVersion=2')),true);assert.equal(websiteDeliveryVersionMatches(output,new URLSearchParams('version=3&cmsVersion=1')),false);
const user='11111111-1111-4111-8111-111111111111';
const fs=require("node:fs");
const executor=fs.readFileSync("src/lib/assistant-work/website-paid-production.ts","utf8");
const worker=fs.readFileSync("src/app/api/studio/website-paid-worker/route.ts","utf8");
assert(executor.indexOf('from("website_paid_jobs")')<executor.indexOf("const ledger = createWebsiteCreditLedger"));
assert(executor.includes('else if(websitePaidQueueEnabled()||queued)'));
assert(executor.includes('queued?.state!=="claimed"'));
assert(executor.includes('Date.parse(queued.updated_at)!==Date.parse(workerClaim.updatedAt)'));
assert(executor.includes('queued.plan_hash!==planHash'));
assert(worker.includes('executePaidWebsiteProduction(raw,user,{updatedAt:stamp})'));

assert.equal(websitePaidCanaryAllowed(user,base),false,'no canary list must fail closed');
const ownerOnly={...base,CRELAVO_WEBSITE_COMMERCIAL_ACCEPTED:"false",CRELAVO_WEBSITE_OWNER_ACCEPTANCE_ENABLED:"true",ADMIN_EMAIL:"owner@example.test",CRELAVO_WEBSITE_PUBLIC_PAID_ENABLED:"true",CRELAVO_WEBSITE_ATOMIC_CANARY_USER_IDS:user};
assert.equal(websiteOwnerAcceptanceEnabled(ownerOnly),true);
assert.equal(websitePaidProductionEnabled(ownerOnly),true,"owner acceptance is separate from commercial approval");
assert.equal(websitePaidCanaryAllowed(user,ownerOnly),false,"owner acceptance must not activate public or list");
assert.equal(websitePaidProductionEnabled({...ownerOnly,ADMIN_EMAIL:""}),false);
assert.equal(websitePaidProductionEnabled({...ownerOnly,VERCEL_ENV:"preview"}),false);
assert.equal(websitePaidCanaryAllowed(user,{...base,CRELAVO_WEBSITE_PUBLIC_PAID_ENABLED:"true"}),true);
assert.equal(websitePaidCanaryAllowed(user,{...base,VERCEL_ENV:"preview",CRELAVO_WEBSITE_PUBLIC_PAID_ENABLED:"true"}),false);
assert.equal(websitePaidCanaryAllowed(user,{...base,CRELAVO_WEBSITE_ATOMIC_CANARY_USER_IDS:user}),true);
assert.equal(websitePaidCanaryAllowed(user,{...base,CRELAVO_WEBSITE_ATOMIC_CANARY_USER_IDS:'22222222-2222-4222-8222-222222222222'}),false);
assert.equal(websitePaidCanaryAllowed('invalid',{...base,CRELAVO_WEBSITE_ATOMIC_CANARY_USER_IDS:user}),false);
assert.equal(websitePaidCanaryAllowed(user,{...base,CRELAVO_WEBSITE_ATOMIC_CANARY_USER_IDS:'*'}),false);

for(const env of [
 {...base,VERCEL_ENV:'preview'},
 {...base,VERCEL_ENV:'development'},
 {...base,CRELAVO_WEBSITE_ATOMIC_PAID_ENABLED:'false'},
 {...base,CRELAVO_WEBSITE_COMMERCIAL_ACCEPTED:'false'},
 {...base,SUPABASE_SERVICE_ROLE_KEY:''},
 {...base,NEXT_PUBLIC_SUPABASE_URL:''},
 {...base,NEXT_PUBLIC_SUPABASE_URL:'https://bwzxdxqgrgbsvndinmrv.supabase.co'},
 {...base,NEXT_PUBLIC_SUPABASE_URL:'https://yahegfagwxvixjnybkaw.supabase.co.invalid'},
 {...base,SUPABASE_SERVICE_ROLE_KEY:'  '},
 {...base,STUDIO_AGENT_ISOLATED_PREVIEW:'true'},
])assert.equal(websitePaidProductionEnabled(env),false,'a missing gate must deny render');
(async()=>{
 const was={...process.env};
 try{
  Object.assign(process.env,base,{ADMIN_EMAIL:'owner@example.test',CRELAVO_WEBSITE_OWNER_ACCEPTANCE_ENABLED:'false',CRELAVO_WEBSITE_PUBLIC_PAID_ENABLED:'false',CRELAVO_WEBSITE_ATOMIC_CANARY_USER_IDS:''});
  delete process.env.STUDIO_AGENT_ISOLATED_PREVIEW;
  assert.equal(await websitePaidLiveAccountAllowed(user),false,'commercial acceptance must not bypass explicit owner acceptance');assert.equal(ownerLookup,0);
  process.env.CRELAVO_WEBSITE_OWNER_ACCEPTANCE_ENABLED='true';assert.equal(await websitePaidLiveAccountAllowed(user),true);assert.equal(ownerLookup,1);
  ownerRecord.email='other@example.test';assert.equal(await websitePaidLiveAccountAllowed(user),false);assert.equal(ownerLookup,2);
  ownerRecord.email='owner@example.test';ownerRecord.email_confirmed_at='';assert.equal(await websitePaidLiveAccountAllowed(user),false);assert.equal(ownerLookup,3);
  databaseReads=0;
  delete process.env.CRELAVO_WEBSITE_ATOMIC_PAID_ENABLED;
  const reply=await executePaidWebsiteProduction({productionId:'00000000-0000-4000-8000-000000000000',planHash:'a'.repeat(64)},{id:'00000000-0000-4000-8000-000000000001'});
  assert.equal(reply.status,503);
  assert.equal(reply.payload.executionReady,false);
  assert.equal(reply.payload.safeToRetryAutomatically,false);
  assert.equal(databaseReads,0);
  console.log('website-paid-production-gate-smoke ok: all gates fail closed; no DB call');
 }finally{for(const key of ['VERCEL_ENV','CRELAVO_WEBSITE_ATOMIC_PAID_ENABLED','CRELAVO_WEBSITE_COMMERCIAL_ACCEPTED','SUPABASE_SERVICE_ROLE_KEY','NEXT_PUBLIC_SUPABASE_URL','ADMIN_EMAIL','CRELAVO_WEBSITE_OWNER_ACCEPTANCE_ENABLED','CRELAVO_WEBSITE_PUBLIC_PAID_ENABLED','CRELAVO_WEBSITE_ATOMIC_CANARY_USER_IDS','STUDIO_AGENT_ISOLATED_PREVIEW']){if(was[key]===undefined)delete process.env[key];else process.env[key]=was[key];}}
})().catch(e=>{console.error(e);process.exitCode=1;});
