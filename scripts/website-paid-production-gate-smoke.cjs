// Production Website billing is disabled unless every deployment gate is explicit.
const assert=require('node:assert/strict');
const {load}=require('./studio-agent-test-loader.cjs');
let databaseReads=0;
const {websitePaidProductionEnabled,websitePaidCanaryAllowed,websitePaidAccountAllowed,websiteAdminPilotEnabled,websitePublicAdmissionEnabled,executePaidWebsiteProduction}=load('src/lib/assistant-work/website-paid-production.ts',{
 '@/lib/supabase':{supabaseAdmin:()=>{databaseReads++;throw Error('database_must_not_be_called_when_disabled');}},
 '@/lib/crelavo/categoryCatalog':{getCategory:()=>({packs:[]})},
 './website-credit-ledger':{createWebsiteCreditLedger:()=>{throw Error('ledger_must_not_be_created_when_disabled');}},
 './website-atomic-runner':{runIsolatedWebsiteGeneration:()=>{throw Error('production_must_not_run_when_disabled');}},
 './website-brief':{websitePlanHash:()=>'',normalizeAssistantWebsiteBrief:()=>({}),missingWebsiteBrief:()=>[],unsupportedWebsiteScope:()=>[]},
});
const base={VERCEL_ENV:'production',CRELAVO_WEBSITE_ATOMIC_PAID_ENABLED:'true',
 SUPABASE_SERVICE_ROLE_KEY:'test-server-secret',NEXT_PUBLIC_SUPABASE_URL:'https://example.supabase.co'};
assert.equal(websitePaidProductionEnabled(base),true);
const user='11111111-1111-4111-8111-111111111111';
assert.equal(websitePaidCanaryAllowed(user,base),false,'no canary list must fail closed');
assert.equal(websitePaidCanaryAllowed(user,{...base,CRELAVO_WEBSITE_ATOMIC_CANARY_USER_IDS:user}),true);
assert.equal(websitePaidCanaryAllowed(user,{...base,CRELAVO_WEBSITE_ATOMIC_CANARY_USER_IDS:'22222222-2222-4222-8222-222222222222'}),false);
assert.equal(websitePaidCanaryAllowed('invalid',{...base,CRELAVO_WEBSITE_ATOMIC_CANARY_USER_IDS:user}),false);
assert.equal(websitePaidCanaryAllowed(user,{...base,CRELAVO_WEBSITE_ATOMIC_CANARY_USER_IDS:'*'}),false);

const pilot={...base,CRELAVO_WEBSITE_ATOMIC_PAID_ENABLED:'false',CRELAVO_WEBSITE_ATOMIC_ADMIN_PILOT:'true',ADMIN_EMAIL:'owner@example.test',NEXT_PUBLIC_SUPABASE_URL:'https://yahegfagwxvixjnybkaw.supabase.co'};
const owner={id:user,email:'owner@example.test',email_confirmed_at:'2026-01-01'};
assert.equal(websiteAdminPilotEnabled(pilot),true);
assert.equal(websitePaidProductionEnabled(pilot),true);
assert.equal(websitePaidAccountAllowed(owner,pilot),true);
assert.equal(websitePaidAccountAllowed({...owner,email:'other@example.test'},pilot),false);
assert.equal(websitePaidAccountAllowed({...owner,email_confirmed_at:undefined},pilot),false);
assert.equal(websitePaidAccountAllowed(owner,{...pilot,VERCEL_ENV:'preview'}),false);
assert.equal(websitePaidAccountAllowed(owner,{...pilot,NEXT_PUBLIC_SUPABASE_URL:'https://example.supabase.co'}),false);
assert.equal(websitePaidAccountAllowed(owner,{...pilot,CRELAVO_WEBSITE_ATOMIC_ADMIN_PILOT:'false'}),false);
const publicRelease={...pilot,CRELAVO_WEBSITE_ATOMIC_PAID_ENABLED:'true',CRELAVO_WEBSITE_ATOMIC_PUBLIC_ENABLED:'true'};
assert.equal(websitePublicAdmissionEnabled(publicRelease),true);
assert.equal(websitePaidAccountAllowed({...owner,email:'customer@example.test'},publicRelease),true);
assert.equal(websitePaidAccountAllowed({...owner,email_confirmed_at:undefined},publicRelease),false);
assert.equal(websitePaidAccountAllowed({...owner,email:'customer@example.test'},{...publicRelease,CRELAVO_WEBSITE_ATOMIC_PUBLIC_ENABLED:'false'}),false);
assert.equal(websitePublicAdmissionEnabled({...publicRelease,VERCEL_ENV:'preview'}),false);
assert.equal(websitePublicAdmissionEnabled({...publicRelease,NEXT_PUBLIC_SUPABASE_URL:'https://example.supabase.co'}),false);
assert.equal(websitePublicAdmissionEnabled({...publicRelease,STUDIO_AGENT_ISOLATED_PREVIEW:'true'}),false);
for(const env of [
 {...base,VERCEL_ENV:'preview'},
 {...base,VERCEL_ENV:'development'},
 {...base,CRELAVO_WEBSITE_ATOMIC_PAID_ENABLED:'false'},
 {...base,SUPABASE_SERVICE_ROLE_KEY:''},
 {...base,NEXT_PUBLIC_SUPABASE_URL:''},
 {...base,STUDIO_AGENT_ISOLATED_PREVIEW:'true'},
])assert.equal(websitePaidProductionEnabled(env),false,'a missing gate must deny render');
(async()=>{
 const was={...process.env};
 try{
  delete process.env.CRELAVO_WEBSITE_ATOMIC_PAID_ENABLED;
  delete process.env.CRELAVO_WEBSITE_ATOMIC_ADMIN_PILOT;
  delete process.env.CRELAVO_WEBSITE_ATOMIC_PUBLIC_ENABLED;
  const reply=await executePaidWebsiteProduction({productionId:'00000000-0000-4000-8000-000000000000',planHash:'a'.repeat(64)},{id:'00000000-0000-4000-8000-000000000001'});
  assert.equal(reply.status,503);
  assert.equal(reply.payload.executionReady,false);
  assert.equal(reply.payload.safeToRetryAutomatically,false);
  assert.equal(databaseReads,0);
  console.log('website-paid-production-gate-smoke ok: all gates fail closed; no DB call');
 }finally{for(const key of ['CRELAVO_WEBSITE_ATOMIC_PAID_ENABLED','CRELAVO_WEBSITE_ATOMIC_ADMIN_PILOT','CRELAVO_WEBSITE_ATOMIC_PUBLIC_ENABLED']){if(was[key]===undefined)delete process.env[key];else process.env[key]=was[key];}}
})().catch(e=>{console.error(e);process.exitCode=1;});

require("node:child_process").execFileSync(process.execPath,["scripts/website-paid-builder-bridge-smoke.cjs"],{stdio:"inherit"});
