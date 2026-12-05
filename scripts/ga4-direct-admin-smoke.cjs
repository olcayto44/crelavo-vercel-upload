const assert=require("node:assert/strict"),crypto=require("node:crypto"),{load}=require("./studio-agent-test-loader.cjs");
const {ga4Realtime,ga4History,ga4MinuteTrend,ga4Advanced,ga4Paths,parseGA4Range,ga4PaidSearchTerms}=load("src/lib/ga4-admin.ts");
const {searchConsoleReport,searchPeriods}=load("src/lib/search-console-admin.ts");

async function trafficReadOnly(){
 if(process.env.VERCEL_ENV!=="production"||process.env.VERCEL_GIT_COMMIT_REF!=="diagnostics/traffic-readonly-20261205")return;
 const clean=(x)=>String(x??"").replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,"[redacted]").replace(/https?:\/\/[^\s]+/gi,v=>{try{const u=new URL(v);return u.origin+u.pathname}catch{return "[url]"}}).slice(0,180);
 const log=(kind,data)=>console.log("TRAFFIC_READONLY "+kind+" "+JSON.stringify(data));
 const safe=async(kind,fn)=>{try{log(kind,await fn())}catch(e){log(kind,{error:/^[a-z0-9_]{1,64}$/.test(e?.message??"")?e.message:"read_unavailable"})}};
 const c=JSON.parse(process.env.GA4_SERVICE_ACCOUNT_JSON??"{}"),prop=process.env.GA4_PROPERTY_ID;
 if(c.type!=="service_account"||!c.client_email?.endsWith(".iam.gserviceaccount.com")||!c.private_key||!/^\d{1,20}$/.test(prop??"")){log("config",{error:"not_configured"});return}
 async function auth(scope){
 const now=Math.floor(Date.now()/1000),enc=o=>Buffer.from(JSON.stringify(o)).toString("base64url"),a=enc({alg:"RS256",typ:"JWT"})+"."+enc({iss:c.client_email,scope,aud:"https://oauth2.googleapis.com/token",iat:now,exp:now+3600});
 const jwt=a+"."+crypto.createSign("RSA-SHA256").update(a).end().sign(c.private_key.replace(/\\n/g,"\n")).toString("base64url");
 const r=await fetch("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:jwt}),redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error("google_auth_"+r.status);const d=await r.json();if(!d.access_token)throw Error("google_auth_failed");return d.access_token;
 }
 async function call(url,t,body){const r=await fetch(url,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+t,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{}),redirect:"error",signal:AbortSignal.timeout(15000)});
 const d=await r.json();if(!r.ok){const e=JSON.stringify(d.error??{});throw Error(e.includes("SERVICE_DISABLED")||e.includes("accessNotConfigured")?"api_disabled":"google_http_"+r.status)}return d}
 const runGsc=async()=>{const t=await auth("https://www.googleapis.com/auth/webmasters.readonly"),base="https://www.googleapis.com/webmasters/v3/sites",sites=await call(base,t),site=["sc-domain:crelavo.com","https://www.crelavo.com/","https://crelavo.com/"].find(v=>sites.siteEntry?.some(s=>s.siteUrl===v&&s.permissionLevel!=="siteUnverifiedUser"));
 if(!site)throw Error("property_access_denied");
 const p=searchPeriods(28),p7=searchPeriods(7);log("gsc_property",{site,period:p,period7:p7});
 const endpoint=base+"/"+encodeURIComponent(site)+"/searchAnalytics/query";
 const q=async(period,dimensions,country,limit=100)=>{const d=await call(endpoint,t,{startDate:period.start,endDate:period.end,type:"web",dataState:"final",dimensions,rowLimit:limit,...(country?{dimensionFilterGroups:[{filters:[{dimension:"country",operator:"equals",expression:country}]}]}:{})});
 return (d.rows??[]).map(r=>({keys:(r.keys??[]).map(clean),clicks:r.clicks,impressions:r.impressions,ctr:r.ctr,position:r.position}))};
 const tasks=[];for(const [id,country] of [["global",null],["sg","sgp"],["hk","hkg"]]){
 tasks.push(safe("gsc_"+id,async()=>({total:(await q(p,[],country,1))[0]??null,terms:await q(p,["query"],country,30),pages:await q(p,["page"],country,15),total7:(await q(p7,[],country,1))[0]??null})));
 }tasks.push(safe("gsc_countries",()=>q(p,["country"],null,25)));await Promise.all(tasks)};
 const runGA=async()=>{const t=await auth("https://www.googleapis.com/auth/analytics.readonly"),base="https://analyticsdata.googleapis.com/v1beta/properties/"+prop+":runReport";
 const q=async(dims,metrics,country,range="today",limit=30,filter)=>{const filters=[...(country?[{filter:{fieldName:"countryId",stringFilter:{matchType:"EXACT",value:country}}}]:[]),...(filter?[filter]:[])];const d=await call(base,t,{dateRanges:[{startDate:range,endDate:"today"}],dimensions:dims.map(name=>({name})),metrics:metrics.map(name=>({name})),limit:String(limit),...(filters.length?{dimensionFilter:filters.length===1?filters[0]:{andGroup:{expressions:filters}}}:{}),orderBys:[{metric:{metricName:metrics[0]},desc:true}]});
 return {rows:(d.rows??[]).map(r=>({k:r.dimensionValues?.map(v=>clean(v.value))??[],v:r.metricValues?.map(v=>Number(v.value))??[]})),rowCount:d.rowCount??0,thresholded:!!d.metadata?.subjectToThresholding,timeZone:d.metadata?.timeZone??null}};
 const m=["sessions","activeUsers","screenPageViews","engagedSessions","averageSessionDuration"],tasks=[];
 tasks.push(safe("ga_country_today",()=>q(["countryId","country"],m,null,"today",30)));
 for(const country of ["SG","HK"]){
 tasks.push(safe("ga_"+country+"_source",()=>q(["sessionSourceMedium"],m,country,"today",20)));
 tasks.push(safe("ga_"+country+"_landing",()=>q(["landingPage","sessionSourceMedium"],m,country,"today",25)));
 tasks.push(safe("ga_"+country+"_device",()=>q(["deviceCategory","browser","operatingSystem"],m,country,"today",20)));
 tasks.push(safe("ga_"+country+"_host",()=>q(["hostName"],["screenPageViews","activeUsers"],country,"today",20)));
 tasks.push(safe("ga_"+country+"_events",()=>q(["eventName"],["eventCount","totalUsers"],country,"today",30)));
 tasks.push(safe("ga_"+country+"_7d",()=>q(["date"],m,country,"6daysAgo",7)));
 tasks.push(safe("ga_"+country+"_paid",()=>q(["sessionGoogleAdsQuery"],["sessions","activeUsers"],country,"6daysAgo",15)));
 }
 tasks.push(safe("ga_admin_paths",()=>q(["pagePath"],["screenPageViews","activeUsers"],null,"today",30,{filter:{fieldName:"pagePath",stringFilter:{matchType:"BEGINS_WITH",value:"/admin"}}})));
 tasks.push(safe("ga_sources",()=>q(["sessionSourceMedium"],m,null,"today",25)));
 await Promise.all(tasks)};
 await Promise.all([safe("gsc_status",runGsc),safe("ga_status",runGA)]);
 log("done",{readOnly:true,paidDispatch:false});
}

const report=(metrics,dimensions=[],values=[],labels=[])=>({metricHeaders:metrics.map(name=>({name})),dimensionHeaders:dimensions.map(name=>({name})),rows:[{metricValues:values.map(value=>({value:String(value)})),dimensionValues:labels.map(value=>({value}))}],rowCount:1});
const {registrationReport}=load("src/lib/admin-registration-report.ts");
(async()=>{
 await trafficReadOnly();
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
 const ads=await ga4PaidSearchTerms(7,async(url,opts)=>{assert(url.endsWith(":runReport"));const b=JSON.parse(opts.body);assert.deepEqual(b.dimensions.map(d=>d.name),["sessionGoogleAdsQuery","sessionGoogleAdsCampaignName"]);return Response.json(report(["sessions","activeUsers","screenPageViews"],["sessionGoogleAdsQuery","sessionGoogleAdsCampaignName"],[2,1,3],["ai video","fixture campaign"]))});assert.equal(ads.terms[0].query,"ai video");
 console.log("PASS Search Console organic and GA4 paid query fixtures, readonly scope, opportunity rules and period math");
 process.env.GA4_PROPERTY_ID="999";await assert.rejects(()=>ga4Realtime(async()=>Response.json({error:{details:[{reason:"SERVICE_DISABLED"}]}},{status:403})),e=>e.code==="api_disabled");
 console.log("PASS GA4 direct admin: missing config, signed readonly assertion, exact independent realtime counts, cache, history, access failure; synthetic only");
})().catch(e=>{console.error(e);process.exitCode=1});
