const assert=require("node:assert/strict"),crypto=require("node:crypto"),{load}=require("./studio-agent-test-loader.cjs");
const {ga4Realtime,ga4History,ga4MinuteTrend,ga4Advanced,ga4Paths,ga4TrafficQuality,parseGA4Range,ga4PaidSearchTerms}=load("src/lib/ga4-admin.ts");
const {searchConsoleReport,searchCountryDetail,searchPeriods}=load("src/lib/search-console-admin.ts");
const report=(metrics,dimensions=[],values=[],labels=[])=>({metricHeaders:metrics.map(name=>({name})),dimensionHeaders:dimensions.map(name=>({name})),rows:[{metricValues:values.map(value=>({value:String(value)})),dimensionValues:labels.map(value=>({value}))}],rowCount:1});
const {qualityClass,summarizeQuality}=load("src/lib/admin-traffic-quality.ts");
const {registrationReport}=load("src/lib/admin-registration-report.ts");
(async()=>{
 const v={country:"SG",source:"direct",device:"desktop",landing_path:"/a",referrer:null,utm_term:null,user_id:null,first_seen_at:"2026-12-05T00:00:00Z",last_seen_at:"2026-12-05T00:00:00Z",active_seconds:0,page_views:1};
 const now=Date.parse("2026-12-05T00:02:00Z");
 assert.equal(qualityClass(v,now),"low_signal");assert.equal(qualityClass({...v,user_id:"member"},now),"member");assert.equal(qualityClass({...v,last_seen_at:"2026-12-05T00:01:59Z"},now),"pending");assert.equal(qualityClass({...v,active_seconds:40},now),"engaged");assert.equal(qualityClass({...v,referrer:"https://google.com"},now),"unclassified");assert.equal(summarizeQuality([v,{...v,country:"HK",user_id:"member"}],now).total.sessions,2);
 console.log("PASS traffic quality: low-signal not bot, active pending, member protected, referrer and engagement");
 // One bounded read-only production-candidate verification, no credential or private row output.
 if(process.env.VERCEL_ENV==="production"&&process.env.VERCEL_GIT_COMMIT_REF==="hotfix/traffic-quality-seo-20261205"){
  const live=await Promise.allSettled([ga4TrafficQuality(7,"SG"),searchCountryDetail(28,"sgp",""),ga4TrafficQuality(7,"")]);
  const g=live[0],s=live[1],all=live[2];
  console.log("TRAFFIC_QUALITY_LIVE_READ "+JSON.stringify({ga:g.status==="fulfilled"?Object.fromEntries(Object.entries(g.value.reports).map(([k,v])=>[k,v===null?null:{rows:v.rows.length,thresholded:v.thresholded,...(["adminPages","publicPageTotal"].includes(k)?{total:v.rows[0]?.values[0]??null}:{})}])):{error:g.reason?.code??"unavailable"},gsc:s.status==="fulfilled"?{property:s.value.property,terms:s.value.terms.length,triples:s.value.triples.length,country:s.value.country,clicks:s.value.total?.clicks??null}:{error:s.reason?.code??"unavailable"},adminAll:all.status==="fulfilled"?{total:all.value.reports.adminPages?.rows[0]?.values[0]??null,error:all.value.errors.adminPages??null}:null,adminSGError:g.status==="fulfilled"?g.value.errors.adminPages??null:null,readOnly:true}));
 }
 const account=(id,email,created_at,extra={})=>({id,email,created_at,...extra});
 const a=account("a","member@example.test","2026-12-04T21:01:00Z",{email_confirmed_at:"2026-12-04T21:02:00Z"}),b=account("b","other@example.test","2026-12-04T20:59:00Z");
 const registrations=registrationReport([a,a,b,account("c","owner@example.test","2026-12-05T00:00:00Z"),account("d","admin@example.test","2026-12-05T00:00:00Z"),account("e",null,"2026-12-05T00:00:00Z",{is_anonymous:true})],[{id:"d",role:"admin"}],["OWNER@example.test"],7,new Date("2026-12-05T10:00:00Z"));
 assert.equal(registrations.today,1);assert.equal(registrations.yesterday,1);assert.equal(registrations.totalMembers,2);assert.equal(registrations.last7,2);assert.equal(registrations.users[0].id,"a");assert.equal(registrations.users[0].confirmed,true);assert.equal(registrations.daily.length,7);
 console.log("PASS registration report: Auth timestamp, Istanbul midnight, unique accounts, missing profile, admin and anonymous exclusion");

 delete process.env.GA4_PROPERTY_ID;delete process.env.GA4_SERVICE_ACCOUNT_JSON;
 let calls=0;await assert.rejects(()=>ga4Realtime(async()=>{calls++;throw Error("unexpected")}),e=>e.code==="not_configured");assert.equal(calls,0);
 const {privateKey,publicKey}=crypto.generateKeyPairSync("rsa",{modulusLength:2048});
 process.env.GA4_PROPERTY_ID="123456789";
 process.env.GA4_SERVICE_ACCOUNT_JSON=JSON.stringify({type:"service_account",client_email:"fixture@fixture.iam.gserviceaccount.com",private_key:privateKey.export({type:"pkcs8",format:"pem"})});
 let authCalls=0;const ranges=[];
 const transport=async(url,opts)=>{
  if(url==="https://oauth2.googleapis.com/token"){authCalls++;const jwt=opts.body.get("assertion"),[a,b,c]=jwt.split(".");assert(crypto.verify("RSA-SHA256",Buffer.from(a+"."+b),publicKey,Buffer.from(c,"base64url")));const claims=JSON.parse(Buffer.from(b,"base64url"));assert.equal(claims.scope,"https://www.googleapis.com/auth/analytics.readonly");return Response.json({access_token:"fixture",expires_in:3600});}
  assert(url.startsWith("https://analyticsdata.googleapis.com/v1beta/properties/123456789:"));assert.equal(opts.headers.Authorization,"Bearer fixture");const b=JSON.parse(opts.body);
  if(url.endsWith(":runRealtimeReport")&&b.dimensions?.[0]?.name==="minutesAgo")return Response.json(report(["activeUsers"],["minutesAgo"],[3],["07"]));
  if(url.endsWith(":runRealtimeReport")){const range=b.minuteRanges[0].startMinutesAgo;ranges.push(range);return Response.json(report(["activeUsers"],[],[range===4?2:7]));}
  if(url.endsWith(":batchRunReports")){assert([4,5].includes(b.requests.length));return Response.json({reports:b.requests.map(q=>{const m=q.metrics.map(x=>x.name),d=q.dimensions.map(x=>x.name);return report(m,d,m.map(()=>8),d.map(x=>x==="date"?"20261205":x==="pagePath"?"/":x==="countryId"?"TR":"example"));})});}
  return Response.json(report(["activeUsers","sessions","screenPageViews"],["deviceCategory"],[3,4,5],["mobile"]));
 };
 const live=await ga4Realtime(transport);assert.equal(live.active5Minutes,2);assert.equal(live.active30Minutes,7);assert.deepEqual(ranges.sort((a,b)=>a-b),[4,29]);await ga4Realtime(transport);assert.equal(ranges.length,2);
 const h=await ga4History(7,transport);assert.equal(h.totals.totalUsers,8);assert.equal(h.devices[0].label,"mobile");assert.equal(authCalls,1);
 const range=parseGA4Range("2026-01-01","2026-01-07");assert.equal(range.startDate,"2026-01-01");assert.throws(()=>parseGA4Range("2026-01-01","2026-05-01"),e=>e.code==="invalid_report_request");assert.throws(()=>parseGA4Range("2026-02-30","2026-03-01"),e=>e.code==="invalid_report_request");
 const custom=await ga4History(7,transport,range);assert.equal(custom.totals.sessions,8);
 const advanced=await ga4Advanced(7,transport,range);assert.equal(advanced.prior.startDate,"2025-12-25");assert.equal(advanced.prior.endDate,"2025-12-31");assert.equal(advanced.countries[0].code,"TR");assert.equal(advanced.campaigns[0].sessions,8);
 const paths=await ga4Paths(7,async(url,opts)=>{assert(url.endsWith(":runReport"));const q=JSON.parse(opts.body),d=q.dimensions.map(x=>x.name),m=q.metrics.map(x=>x.name);
 if(d[0]==="pagePath")return Response.json(report(m,d,[12,6],["/ai-video"]));
 if(d[0]==="landingPage"){assert.deepEqual(d,["landingPage","sessionSourceMedium"]);return Response.json(report(m,d,[4,3],["/pricing","google / cpc"]));}
 assert.equal(d[0],"pageReferrer");const values=[["https://example.org/article?private=secret#x",5],["https://example.org/article?other=x",3],["https://www.crelavo.com/pricing",10],["javascript:alert(1)",1]];
 return Response.json({metricHeaders:m.map(name=>({name})),dimensionHeaders:d.map(name=>({name})),rows:values.map(([value,n])=>({metricValues:[{value:String(n)}],dimensionValues:[{value}]})),rowCount:4});
 },range);
 assert.deepEqual(paths.pages,[{path:"/ai-video",views:12,users:6}]);assert.deepEqual(paths.entries,[{path:"/pricing",source:"google / cpc",sessions:4,users:3}]);assert.deepEqual(paths.referrers,[{url:"https://example.org/article",views:8}]);
 const partial=await ga4Paths(1,async(url,opts)=>{const q=JSON.parse(opts.body),d=q.dimensions.map(x=>x.name),m=q.metrics.map(x=>x.name);if(d[0]==="pageReferrer")return Response.json({}, {status:503});return Response.json(report(m,d,[2,1],d.map(()=>"/")))});assert.equal(partial.referrers,null);assert.equal(partial.pages[0].views,2);
 console.log("PASS GA4 URL reports: page ranking, landing/source, query redaction, external-only referrers and partial failure");
 const minute=await ga4MinuteTrend(transport);assert.deepEqual(minute.minutes,[{minutesAgo:7,activeUsers:3}]);
 const period=searchPeriods(7,new Date("2026-12-05T12:00:00Z"));assert.deepEqual(period,{start:"2026-11-26",end:"2026-12-02",priorStart:"2026-11-19",priorEnd:"2026-11-25"});
 const gscTransport=async(url,opts)=>{if(url==="https://oauth2.googleapis.com/token"){const [a,b,c]=opts.body.get("assertion").split(".");assert(crypto.verify("RSA-SHA256",Buffer.from(a+"."+b),publicKey,Buffer.from(c,"base64url")));assert.equal(JSON.parse(Buffer.from(b,"base64url")).scope,"https://www.googleapis.com/auth/webmasters.readonly");return Response.json({access_token:"gsc-fixture",expires_in:3600})}
 assert.equal(opts.headers.Authorization,"Bearer gsc-fixture");if(url==="https://www.googleapis.com/webmasters/v3/sites")return Response.json({siteEntry:[{siteUrl:"sc-domain:crelavo.com",permissionLevel:"siteRestrictedUser"}]});
 assert(url.includes("sc-domain%3Acrelavo.com"));const q=JSON.parse(opts.body),keys=q.dimensions.map(x=>x==="query"?"ai video generator":x==="page"?"https://www.crelavo.com/en/ai-video":x==="country"?"tur":"2026-12-02");assert.equal(q.dataState,"final");return Response.json({rows:[{keys,clicks:1,impressions:100,ctr:.01,position:8}]});};
 const seo=await searchConsoleReport(7,gscTransport);assert.equal(seo.property,"sc-domain:crelavo.com");assert.equal(seo.lowCTR.length,1);assert.equal(seo.quickWins.length,1);assert.equal(seo.adCandidates.length,1);assert.equal(seo.categories[0].label,"ai-video");assert.equal(seo.terms[0].clickChange,0);
 const countryDetail=await searchCountryDetail(28,"sgp","ai video generator",async(url,opts)=>{
 if(url==="https://www.googleapis.com/webmasters/v3/sites")return Response.json({siteEntry:[{siteUrl:"sc-domain:crelavo.com",permissionLevel:"siteRestrictedUser"}]});
 const q=JSON.parse(opts.body),d=q.dimensions;
 if(d.join(",")!=="country"){assert(q.dimensionFilterGroups[0].filters.some(f=>f.dimension==="country"&&f.expression==="sgp"))}
 if(d.includes("date")||d.length===3)assert(q.dimensionFilterGroups[0].filters.some(f=>f.dimension==="query"&&f.expression==="ai video generator"));
 return Response.json({rows:[{keys:d.map(k=>k==="query"?"ai video generator":k==="country"?"sgp":k==="page"?"https://www.crelavo.com/ai-video":"2026-12-02"),clicks:1,impressions:10,ctr:.1,position:10}]});
 });assert.equal(countryDetail.country,"sgp");assert.equal(countryDetail.triples[0].keys.length,3);assert.equal(countryDetail.daily[0].keys[0],"2026-12-02");
 const qual=await ga4TrafficQuality(7,"SG",async(url,opts)=>{assert(url.endsWith(":runReport"));const q=JSON.parse(opts.body),d=q.dimensions.map(x=>x.name),m=q.metrics.map(x=>x.name);assert(q.dimensionFilter.andGroup.expressions.some(x=>x.filter?.fieldName==="hostName"));assert(q.dimensionFilter.andGroup.expressions.some(x=>x.filter?.fieldName==="countryId"&&x.filter.stringFilter.value==="SG"));if(d[0]==="sessionGoogleAdsQuery")return Response.json({}, {status:503});return Response.json(report(m,d,m.map(()=>3),d.map(()=>"fixture")))});
 assert(qual.reports.publicPages);assert(qual.reports.adminPages);assert.equal(qual.reports.paid,null);
 const empty=await ga4TrafficQuality(1,"HK",async(url,opts)=>{const b=JSON.parse(opts.body),d=b.dimensions.map(x=>x.name),m=b.metrics.map(x=>x.name);const admin=b.dimensionFilter.andGroup.expressions.some(x=>x.filter?.fieldName==="pagePath");if(admin&&d.length===0)return Response.json({}, {status:503});if(admin&&d[0]==="pagePath")return Response.json({dimensionHeaders:d.map(name=>({name})),metricHeaders:m.map(name=>({name})),rowCount:0,rows:[]});return Response.json(report(m,d,m.map(()=>3),d.map(()=>"fixture")))});
 assert.equal(empty.reports.adminPages.rows[0].values[0],0);
 const unavailable=await ga4TrafficQuality(30,"HK",async(url,opts)=>{const b=JSON.parse(opts.body),d=b.dimensions.map(x=>x.name),m=b.metrics.map(x=>x.name);if(b.dimensionFilter.andGroup.expressions.some(x=>x.filter?.fieldName==="pagePath"))return Response.json({}, {status:503});return Response.json(report(m,d,m.map(()=>3),d.map(()=>"fixture")))});
 assert.equal(unavailable.reports.adminPages,null);assert(unavailable.errors.adminPages);
 console.log("PASS admin page total fallback: validated zero, unavailable report remains unknown");
 console.log("PASS country-query-page and daily keyword filters; GA4 canonical host and country filters, independent partial failure");
 const ads=await ga4PaidSearchTerms(7,async(url,opts)=>{assert(url.endsWith(":runReport"));const b=JSON.parse(opts.body);assert.deepEqual(b.dimensions.map(d=>d.name),["sessionGoogleAdsQuery","sessionGoogleAdsCampaignName"]);return Response.json(report(["sessions","activeUsers","screenPageViews"],["sessionGoogleAdsQuery","sessionGoogleAdsCampaignName"],[2,1,3],["ai video","fixture campaign"]))});assert.equal(ads.terms[0].query,"ai video");
 console.log("PASS Search Console organic and GA4 paid query fixtures, readonly scope, opportunity rules and period math");
 process.env.GA4_PROPERTY_ID="999";await assert.rejects(()=>ga4Realtime(async()=>Response.json({error:{details:[{reason:"SERVICE_DISABLED"}]}},{status:403})),e=>e.code==="api_disabled");
 console.log("PASS GA4 direct admin: missing config, signed readonly assertion, exact independent realtime counts, cache, history, access failure; synthetic only");
})().catch(e=>{console.error(e);process.exitCode=1});
