const assert=require("node:assert/strict"),crypto=require("node:crypto"),{load}=require("./studio-agent-test-loader.cjs");
const {ga4Realtime,ga4History}=load("src/lib/ga4-admin.ts");
const report=(metrics,dimensions=[],values=[],labels=[])=>({metricHeaders:metrics.map(name=>({name})),dimensionHeaders:dimensions.map(name=>({name})),rows:[{metricValues:values.map(value=>({value:String(value)})),dimensionValues:labels.map(value=>({value}))}],rowCount:1});
(async()=>{
 delete process.env.GA4_PROPERTY_ID;delete process.env.GA4_SERVICE_ACCOUNT_JSON;
 let calls=0;await assert.rejects(()=>ga4Realtime(async()=>{calls++;throw Error("unexpected")}),e=>e.code==="not_configured");assert.equal(calls,0);
 const {privateKey,publicKey}=crypto.generateKeyPairSync("rsa",{modulusLength:2048});
 process.env.GA4_PROPERTY_ID="123456789";
 process.env.GA4_SERVICE_ACCOUNT_JSON=JSON.stringify({type:"service_account",client_email:"fixture@fixture.iam.gserviceaccount.com",private_key:privateKey.export({type:"pkcs8",format:"pem"})});
 let authCalls=0;const ranges=[];
 const transport=async(url,opts)=>{
  if(url==="https://oauth2.googleapis.com/token"){authCalls++;const jwt=opts.body.get("assertion"),[a,b,c]=jwt.split(".");assert(crypto.verify("RSA-SHA256",Buffer.from(a+"."+b),publicKey,Buffer.from(c,"base64url")));const claims=JSON.parse(Buffer.from(b,"base64url"));assert.equal(claims.scope,"https://www.googleapis.com/auth/analytics.readonly");return Response.json({access_token:"fixture",expires_in:3600});}
  assert(url.startsWith("https://analyticsdata.googleapis.com/v1beta/properties/123456789:"));assert.equal(opts.headers.Authorization,"Bearer fixture");const b=JSON.parse(opts.body);
  if(url.endsWith(":runRealtimeReport")){const range=b.minuteRanges[0].startMinutesAgo;ranges.push(range);return Response.json(report(["activeUsers"],[],[range===4?2:7]));}
  if(url.endsWith(":batchRunReports")){assert.equal(b.requests.length,5);return Response.json({reports:b.requests.map(q=>{const m=q.metrics.map(x=>x.name),d=q.dimensions.map(x=>x.name);return report(m,d,m.map(()=>8),d.map(x=>x==="date"?"20261205":x==="pagePath"?"/":"example"));})});}
  return Response.json(report(["activeUsers","sessions","screenPageViews"],["deviceCategory"],[3,4,5],["mobile"]));
 };
 const live=await ga4Realtime(transport);assert.equal(live.active5Minutes,2);assert.equal(live.active30Minutes,7);assert.deepEqual(ranges.sort((a,b)=>a-b),[4,29]);await ga4Realtime(transport);assert.equal(ranges.length,2);
 const h=await ga4History(7,transport);assert.equal(h.totals.totalUsers,8);assert.equal(h.devices[0].label,"mobile");assert.equal(authCalls,1);
 process.env.GA4_PROPERTY_ID="999";await assert.rejects(()=>ga4Realtime(async()=>Response.json({error:{details:[{reason:"SERVICE_DISABLED"}]}},{status:403})),e=>e.code==="api_disabled");
 console.log("PASS GA4 direct admin: missing config, signed readonly assertion, exact independent realtime counts, cache, history, access failure; synthetic only");
})().catch(e=>{console.error(e);process.exitCode=1});
