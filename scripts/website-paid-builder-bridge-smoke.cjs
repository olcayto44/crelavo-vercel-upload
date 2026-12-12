const assert=require("node:assert/strict"),fs=require("node:fs"),{load}=require("./studio-agent-test-loader.cjs");
const form=fs.readFileSync("src/components/WebsiteBuilderForm.tsx","utf8");
assert(form.includes('mode.mode==="paid"')&&form.includes('quote.spend!==false')&&form.includes('website?.review?.ready'));
assert(form.indexOf('action:"website_approve"')<form.indexOf('action:"render",render:true'));
assert(form.includes('approved.website?.approvedHash!==quote.planHash')&&form.includes('paidQuote?.signature===paidSignature'));
assert(form.includes('openProject(quote.productionId,true)')&&form.includes('data.paidDeliveryReady!==true')&&form.includes('if(await openProject(paidPendingId,true))'));
assert(form.includes('submitLock.current')&&form.includes('No automatic retry.'));
assert(form.includes('response.status===402&&data.code==="insufficient_credits"')&&form.includes('response.status===502&&data.code==="website_generation_failed_credits_released"'));
const content=fs.readFileSync("src/app/api/website-content/[id]/route.ts","utf8");
assert(content.includes('if (billingBlock) return billingBlock; const output=')&&content.includes('paidDeliveryReady:data.status==="ready"')&&content.includes('Array.isArray(output.websiteFiles)'));
const assistant=fs.readFileSync("src/app/api/assistant-work/route.ts","utf8");
assert(assistant.indexOf('if (!user.email_confirmed_at)')<assistant.indexOf('const outcome = await executePaidWebsiteProduction'));
let verified=true,allowed=false,pilot=false;
const db={auth:{getUser:async()=>({data:{user:{id:"11111111-1111-4111-8111-111111111111",email_confirmed_at:verified?"2026-01-01":null}}})}};
const {GET,POST}=load("src/app/api/websites/generate/route.ts",{
 "@/lib/website-engine":{}, "@/lib/providers/openai":{}, "@/lib/providers/env":{},
 "@/lib/security":{}, "@/lib/content-safety":{},
 "@/lib/supabase":{bearerTokenFromRequest:r=>r.headers.get("authorization"),supabaseAdmin:()=>db},
 "@/lib/crelavo/categoryCatalog":{getCategory:()=>({packs:[{id:"landing_page",label:"Landing Page",credits:500},{id:"business_website",label:"Business Website",credits:1500},{id:"admin",label:"Website + Basic Admin",credits:3500}]})},
 "@/lib/assistant-work/website-paid-production":{websitePaidProductionEnabled:()=>true,websitePaidAccountAllowed:()=>allowed,websiteAdminPilotEnabled:()=>pilot}
});
(async()=>{
 const url="https://www.crelavo.com/api/websites/generate";
 const req=()=>new Request(url,{headers:{authorization:"fixture"}});
 process.env.VERCEL_ENV="production";delete process.env.CRELAVO_WEBSITE_ATOMIC_PAID_ENABLED;
 assert.equal((await GET(new Request(url))).status,401);
 verified=false;assert.equal((await GET(req())).status,403);verified=true;
 let result=await (await GET(req())).json();assert.equal(result.mode,"legacy");assert.equal(result.available,true);assert.equal(result.packs.length,2);
 pilot=true;result=await (await GET(req())).json();assert.equal(result.mode,"legacy");
 allowed=true;result=await (await GET(req())).json();assert.equal(result.mode,"paid");assert.equal(result.available,true);
 pilot=false;allowed=false;
 process.env.CRELAVO_WEBSITE_ATOMIC_PAID_ENABLED="true";
 result=await (await GET(req())).json();assert.equal(result.mode,"paid");assert.equal(result.available,false);
 allowed=true;result=await (await GET(req())).json();assert.equal(result.available,true);
 const denied=await POST(new Request(url,{method:"POST"}));assert.equal(denied.status,409);assert.equal((await denied.json()).error,"website_paid_studio_required");
 console.log("PASS paid Builder mode, package disclosure, verified owner gate and no legacy bypass; no provider calls.");
})().catch(e=>{console.error(e);process.exitCode=1});
