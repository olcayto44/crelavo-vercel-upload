import {createSign} from "node:crypto";
const tokenUrl="https://oauth2.googleapis.com/token";
type ReportRow={dimensionValues?:{value?:string}[];metricValues?:{value?:string}[]};
type Report={rows?:ReportRow[];rowCount?:number;metadata?:{subjectToThresholding?:boolean;dataLossFromOtherRow?:boolean;timeZone?:string}};
const b64=(value:unknown)=>Buffer.from(JSON.stringify(value)).toString("base64url");
async function token(raw:string){
 const account=JSON.parse(raw);
 if(account.type!=="service_account"||typeof account.client_email!=="string"||!account.client_email.endsWith(".gserviceaccount.com")||typeof account.private_key!=="string")throw Error("invalid_configuration");
 const iat=Math.floor(Date.now()/1000);
 const claim=b64({alg:"RS256",typ:"JWT"})+"."+b64({iss:account.client_email,scope:"https://www.googleapis.com/auth/analytics.readonly",aud:tokenUrl,iat,exp:iat+3600});
 const assertion=claim+"."+createSign("RSA-SHA256").update(claim).end().sign(account.private_key).toString("base64url");
 const res=await fetch(tokenUrl,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion}),cache:"no-store",signal:AbortSignal.timeout(8000)});
 if(!res.ok)throw Error("oauth_http_"+res.status);
 const data=await res.json();if(typeof data.access_token!=="string")throw Error("token_missing");return data.access_token;
}
export async function readTurkeyTraffic(period:"today"|"7days"){
 const raw=process.env.GA4_SERVICE_ACCOUNT_JSON,property=(process.env.GA4_PROPERTY_ID||"").trim().replace(/^properties\//,"");
 if(!raw||!/^\d+$/.test(property))throw Error("not_configured");
 const access=await token(raw);
 const report=async(dimensions:string[],metrics:string[]):Promise<Report>=>{
 const response=await fetch("https://analyticsdata.googleapis.com/v1beta/properties/"+property+":runReport",{method:"POST",headers:{"Authorization":"Bearer "+access,"Content-Type":"application/json"},body:JSON.stringify({dateRanges:[{startDate:period==="today"?"today":"6daysAgo",endDate:"today"}],dimensions:dimensions.map(name=>({name})),metrics:metrics.map(name=>({name})),dimensionFilter:{filter:{fieldName:"countryId",stringFilter:{matchType:"EXACT",value:"TR"}}},orderBys:[{metric:{metricName:metrics[0]},desc:true}],limit:100}),cache:"no-store",signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("ga4_http_"+response.status);
 return await response.json();
 };
 const results=await Promise.allSettled([
 report(["city","sessionSourceMedium"],["sessions","engagedSessions","averageSessionDuration"]),
 report(["city","sessionManualTerm","sessionSourceMedium"],["sessions"]),
 report(["sessionSourceMedium","landingPage"],["sessions","engagedSessions"])
 ]);
 return results.map(result=>result.status==="fulfilled"?{report:result.value,error:null}:{report:null,error:result.reason instanceof Error&&/^ga4_http_\d{3}$/.test(result.reason.message)?result.reason.message:"report_unavailable"});
}
