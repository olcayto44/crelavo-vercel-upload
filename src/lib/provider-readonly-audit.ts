// Server-side, read-only credential diagnostics. No generation, billing or writes.
import {providerEnvAliases} from "./providers/aliases";
type Probe={id:string;names:readonly string[];url?:string;header?:string;prefix?:string;extraHeaders?:Record<string,string>;successStatus?:string;requires?:readonly string[];shape?:(d:any)=>boolean};
const probes:Probe[]=[
{id:"openai",names:providerEnvAliases.openai,url:"https://api.openai.com/v1/models",shape:d=>Array.isArray(d?.data)},
{id:"gemini",names:providerEnvAliases.gemini,url:"https://generativelanguage.googleapis.com/v1beta/models",header:"x-goog-api-key",prefix:"",shape:d=>Array.isArray(d?.models)},
{id:"replicate",names:providerEnvAliases.replicate,url:"https://api.replicate.com/v1/account",shape:d=>typeof d?.username==="string"||typeof d?.type==="string"},
{id:"heygen",names:providerEnvAliases.heygen,url:"https://api.heygen.com/v3/users/me",header:"X-Api-Key",prefix:"",shape:d=>typeof d?.data?.username==="string"&&d.data.username.length>0},
{id:"elevenlabs",names:providerEnvAliases.elevenlabs,url:"https://api.elevenlabs.io/v1/models",header:"xi-api-key",prefix:"",successStatus:"MODEL_ENDPOINT_OK",shape:d=>Array.isArray(d)&&d.some(m=>typeof m?.model_id==="string")},
{id:"stability",names:providerEnvAliases.stability,url:"https://api.stability.ai/v1/user/balance",shape:d=>typeof d?.credits==="number"&&Number.isFinite(d.credits)},
{id:"kie",names:["KIE_API_KEY"],url:"https://api.kie.ai/api/v1/chat/credit",shape:d=>d?.code===200&&typeof d?.data==="number"&&Number.isFinite(d.data)},
{id:"poyo",names:["POYO_API_KEY"],url:"https://api.poyo.ai/api/user/balance",shape:d=>d?.code===200&&typeof d?.data?.credits_amount==="number"&&Number.isFinite(d.data.credits_amount)},
{id:"minimax",names:providerEnvAliases.minimax},
{id:"fal",names:providerEnvAliases.fal,url:"https://api.fal.ai/v1/models/pricing?endpoint_id=fal-ai%2Fflux%2Fdev",prefix:"Key ",successStatus:"PRICE_ENDPOINT_OK",shape:d=>Array.isArray(d?.prices)&&d.prices.some((p:any)=>p.endpoint_id==="fal-ai/flux/dev"&&typeof p.unit_price==="number"&&p.currency==="USD")},
{id:"runway",names:providerEnvAliases.runway,url:"https://api.dev.runwayml.com/v1/organization",extraHeaders:{"X-Runway-Version":"2024-11-06"},shape:d=>typeof d?.creditBalance==="number"&&Number.isFinite(d.creditBalance)&&typeof d?.tier==="object"&&d.tier!==null},
{id:"shotstack",names:providerEnvAliases.shotstack,url:"https://api.shotstack.io/edit/stage/templates",header:"x-api-key",prefix:"",shape:d=>d?.success===true&&Array.isArray(d?.response?.templates)},
{id:"dataforseo",names:providerEnvAliases.dataForSeoLogin,requires:providerEnvAliases.dataForSeoPassword,url:"https://api.dataforseo.com/v3/appendix/user_data",prefix:"Basic ",shape:d=>d?.status_code===20000&&d?.cost===0&&d?.tasks_error===0&&Array.isArray(d?.tasks)&&d.tasks.some((t:any)=>t?.status_code===20000&&Array.isArray(t?.result)&&t.result.length>0)},
{id:"higgsfield",names:["HIGGSFIELD_API_KEY"]}
];

// Only allowlisted diagnostic categories may leave the server; never expose provider messages.
async function safeFailureCode(provider:string,r:Response){
 const generic="HTTP_"+r.status;
 if(!["gemini","elevenlabs"].includes(provider))return generic;
 try{
  const reader=r.body?.getReader();if(!reader)return generic;
  let size=0,body="";const decoder=new TextDecoder();
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>16384)return generic;body+=decoder.decode(value,{stream:true});}body+=decoder.decode();}finally{await reader.cancel().catch(()=>{});}
  const d=JSON.parse(body);
  if(provider==="gemini"){
   const allowed=["API_KEY_INVALID","API_KEY_SERVICE_BLOCKED","API_KEY_HTTP_REFERRER_BLOCKED","API_KEY_IP_ADDRESS_BLOCKED","API_KEY_ANDROID_APP_BLOCKED","API_KEY_IOS_APP_BLOCKED","SERVICE_DISABLED","BILLING_DISABLED","CONSUMER_INVALID","ACCESS_DENIED","PERMISSION_DENIED"];
   const reason=Array.isArray(d?.error?.details)?d.error.details.map((x:any)=>x?.reason).find((x:any)=>allowed.includes(x)):undefined;
   if(reason)return generic+"_"+reason;
   if(d?.error?.status==="PERMISSION_DENIED")return generic+"_PERMISSION_DENIED";
  }else{
   const allowed=["missing_permissions","invalid_api_key","authentication_error","authorization_error","quota_exceeded","subscription_required","invalid_request","permission_denied"];
   const code=[d?.detail?.status,d?.detail?.code,d?.error?.code,d?.code].find(x=>allowed.includes(x));
   if(code)return generic+"_"+code.toUpperCase();
  }
 }catch{/* Unknown error: preserve only HTTP status. */}
 return generic;
}

export async function checkOrdinaryProviders(env:Record<string,string|undefined>,request:typeof fetch=fetch,only?:string){
 return Promise.all(probes.filter(p=>!only||p.id===only).map(async p=>{
 const key=p.names.map(n=>env[n]?.trim()).find(v=>v&&!/^(TODO|your_|change_me)/i.test(v));
 const result=(status:string)=>({provider:p.id,status,productionVerified:false});
 if(!key)return result("KEY_NOT_IN_RUNTIME");
 if(p.requires&&!p.requires.some(n=>env[n]?.trim()&&!/^(TODO|your_|change_me)/i.test(env[n]!.trim())))return result("CONFIG_INCOMPLETE");
 if(!p.url||!p.shape)return result("CONFIGURED_ONLY");
 const url=p.id==="shotstack"&&env.VERCEL_ENV==="production"?"https://api.shotstack.io/edit/v1/templates":p.url;
 const credential=p.id==="dataforseo"?Buffer.from(key+":"+p.requires!.map(n=>env[n]?.trim()).find(v=>v&&!/^(TODO|your_|change_me)/i.test(v))).toString("base64"):key;
 try{
 const r=await request(url,{method:"GET",headers:{Accept:"application/json",...p.extraHeaders,[p.header??"Authorization"]:(p.prefix??"Bearer ")+credential},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
 if(!r.ok)return result(await safeFailureCode(p.id,r));
 const d=await r.json();return result(p.shape(d)?p.successStatus??"AUTHENTICATED":"RESPONSE_UNVERIFIED");
 }catch{return result("UNREACHABLE")}
 }));
}
