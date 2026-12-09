const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript");
const source=fs.readFileSync("src/components/auth/RequireFreeAccount.tsx","utf8");
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const pathSource=fs.readFileSync("src/lib/studio-public-path.ts","utf8");
const pathExports={};new Function("exports",ts.transpileModule(pathSource,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(pathExports);
function scenario(pathname,{user=null,loading=false,allowStudioPreview=false}={}){
 const effects=[],calls=[],exports={}; const previous=global.window;global.window={location:{search:"?test=1"}};
 const jsx=(type,props)=>({type,props}); 
 try{
  const dependencies={react:{useEffect:f=>effects.push(f)},"react/jsx-runtime":{jsx,jsxs:jsx,Fragment:"fragment"},"next/navigation":{usePathname:()=>pathname,useRouter:()=>({replace:path=>calls.push(["redirect",path])})},"./AuthProvider":{useAuth:()=>({user,loading,openAuth:(...args)=>calls.push(["auth",...args])})},"@/lib/studio-public-path":pathExports};
  new Function("require","exports",js)(id=>{assert.ok(id in dependencies,id);return dependencies[id]},exports);
  const rendered=exports.RequireFreeAccount({children:"PRIVATE_DASHBOARD_CONTENT",allowStudioPreview});
  effects.forEach(f=>f());
  return {calls,rendered};
 }finally{global.window=previous;}
}
for(const preview of [false,true]){
 const guest=scenario("/dashboard",{allowStudioPreview:preview});
 assert.deepEqual(guest.calls,[["auth","login",{next:"/dashboard?test=1"}]]);
 assert.ok(!JSON.stringify(guest.rendered).includes("PRIVATE_DASHBOARD_CONTENT"));
 const member=scenario("/dashboard",{user:{id:"test-member"},allowStudioPreview:preview});
 assert.deepEqual(member.calls,[]);assert.ok(JSON.stringify(member.rendered).includes("PRIVATE_DASHBOARD_CONTENT"));
}
assert.deepEqual(scenario("/dashboard",{loading:true}).calls,[]);
assert.deepEqual(scenario("/dashboard/studio/video").calls,[["auth","login",{next:"/dashboard/studio/video?test=1"}]]);
assert.deepEqual(scenario("/dashboard/studio/video",{allowStudioPreview:true}).calls,[]);
assert.deepEqual(scenario("/dashboard/credits").calls,[["redirect","/join?returnTo=%2Fdashboard%2Fcredits%3Ftest%3D1"]]);
assert.deepEqual(scenario("/dashboard/partners").calls,[["auth","login",{next:"/dashboard/partners?test=1"}]]);
const dashboard=fs.readFileSync("src/app/dashboard/page.tsx","utf8");
assert.ok(dashboard.includes('href="/dashboard/studio/video"'));assert.ok(!dashboard.includes("/dashboard/studio-v2?category="));
console.log("dashboard-signin-smoke ok: overview login only, member access, preview boundary, existing checkout path preserved");

const partnerApi=fs.readFileSync("src/app/api/partners/me/route.ts","utf8"),partnerPage=fs.readFileSync("src/app/dashboard/partners/page.tsx","utf8"),affiliatePage=fs.readFileSync("src/app/affiliate/page.tsx","utf8"),loginPage=fs.readFileSync("src/app/auth/login/page.tsx","utf8");
assert(partnerApi.includes("db.auth.getUser(token)")&&partnerApi.includes("email_confirmed_at")&&partnerApi.includes('.eq("email",email)')&&partnerApi.includes('.eq("partner_profile_id",p.id)')&&partnerApi.includes('.eq("partner_code",code)'));
assert(!partnerApi.includes("customer_email")&&!partnerApi.includes("bank_iban")&&!partnerApi.includes(".insert(")&&!partnerApi.includes(".update("));
assert(partnerPage.includes("<PartnerMemberStats />")&&affiliatePage.includes('href="#apply"')&&loginPage.includes('openAuth("login"')&&!loginPage.includes("whop.com"));
console.log("PASS partner dashboard sign-in only, confirmed account scope, no customer or bank fields, public application entry");

const adminPartnerPage=fs.readFileSync("src/app/admin/partners/page.tsx","utf8"),publicReferral=fs.readFileSync("src/app/api/partners/referral-event/route.ts","utf8");
for(const name of ["samplePartnerApplications","partnerPerformanceSummary","partnerReferredMembers","partnerPaymentProfiles","partnerPurchaseAttribution","Sample fallback"])assert(!adminPartnerPage.includes(name),name);
assert(adminPartnerPage.includes("getAdminSessionPayload")&&adminPartnerPage.includes('source: "unavailable"')&&adminPartnerPage.includes('count:"exact"')&&adminPartnerPage.includes("Raw click events"));
assert(publicReferral.includes('if(event!=="click")')&&publicReferral.includes('event_type:"click"')&&publicReferral.includes("rateLimit")&&!publicReferral.includes("customer_email")&&!publicReferral.includes("user_id:")&&!publicReferral.includes("email:"));
console.log("PASS admin affiliate real records only, unknown versus empty, owner scope, public clicks cannot forge financial events");
