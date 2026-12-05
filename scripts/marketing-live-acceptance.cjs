const {load}=require("./studio-agent-test-loader.cjs");
const {ga4Marketing,ga4PaidSearchTerms}=load("src/lib/ga4-admin.ts");
const {searchConsoleReport}=load("src/lib/search-console-admin.ts");
const safeCode=e=>/^[a-z_]{1,50}$/.test(e?.code??"")?e.code:"unavailable";
async function check(label,run){try{const result=await run();console.log("MARKETING_QA "+label+" "+JSON.stringify(result))}catch(e){console.log("MARKETING_QA "+label+" "+JSON.stringify({status:"unavailable",code:safeCode(e)}))}}
(async()=>{
 if(process.env.CRELAVO_MARKETING_QA!=="1")return;
 console.log("MARKETING_QA enabled");
 // Never log credentials, account details, search terms or customer information.
 await Promise.all([
 check("geo",async()=>{const d=await ga4Marketing("geo",28);return {status:"ok",rows:d.rows.length}}),
 check("ads_cost",async()=>{const d=await ga4Marketing("cost",28);return {status:"ok",rows:d.rows.length,currencyKnown:!!d.currency}}),
 check("ads_search",async()=>{const d=await ga4PaidSearchTerms(28);return {status:"ok",rows:d.terms.length}}),
 check("seo",async()=>{const d=await searchConsoleReport(28);return {status:"ok",terms:d.terms.length,opportunities:d.quickWins.length,lowCTR:d.lowCTR.length}}),
 check("dataforseo",async()=>{const login=process.env.DATAFORSEO_LOGIN,password=process.env.DATAFORSEO_PASSWORD??process.env.DATAFORSEO_API_PASSWORD;if(!login||!password)return {status:"not_configured"};
 const r=await fetch("https://api.dataforseo.com/v3/appendix/user_data",{method:"GET",headers:{Authorization:"Basic "+Buffer.from(login+":"+password).toString("base64")},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000)});
 if(!r.ok)return {status:"unavailable",http:r.status};const d=await r.json();return {status:d.status_code===20000&&d.tasks?.[0]?.status_code===20000?"ok":"unavailable",providerCode:Number(d.tasks?.[0]?.status_code??d.status_code),costZero:d.cost===0};})
 ]);
 if(process.env.CRELAVO_MARKETING_PAID_QA==="1"){
 const route=load("src/app/api/admin/keyword-research/route.ts",{"@/lib/admin-guard":{requireAdminPermission:async()=>({ok:true,context:{permissions:["owner"]}})},"@/lib/security":{noStoreJson:(d,o)=>Response.json(d,o)}});
 for(const [market,keywords] of [["TR",["yapay zeka video oluşturma","yapay zeka reklam videosu","ürün fotoğrafı"]],["US",["ai video generator","ai product photography","ai ad video generator"]]])await check("keyword_"+market,async()=>{
 const request=paid=>new Request("https://www.crelavo.com/api/admin/keyword-research",{method:"POST",headers:{origin:"https://www.crelavo.com","content-type":"application/json"},body:JSON.stringify({market,keywords,confirmPaid:paid})});
 const r=await route.POST(request(true));const d=await r.json();if(!r.ok)return {status:"unavailable",code:d.error};
 const second=await route.POST(request(false));const cached=await second.json();
 return {status:"ok",rows:d.rows.length,volumeRows:d.rows.filter(x=>x.volume!==null).length,cpcRows:d.rows.filter(x=>x.cpc!==null).length,competitionRows:d.rows.filter(x=>x.competition!==null).length,cost:d.cached?0:d.cost,freeReplay:second.ok&&cached.cached===true};
 });
 }
})().catch(()=>console.log("MARKETING_QA unavailable"));
