// Server-side, read-only credential diagnostics. No generation, billing or writes.
import {providerEnvAliases} from "./providers/aliases";
type Probe={id:string;names:readonly string[];url?:string;header?:string;prefix?:string;shape?:(d:any)=>boolean};
const probes:Probe[]=[
{id:"openai",names:providerEnvAliases.openai,url:"https://api.openai.com/v1/models",shape:d=>Array.isArray(d?.data)},
{id:"gemini",names:providerEnvAliases.gemini,url:"https://generativelanguage.googleapis.com/v1beta/models",header:"x-goog-api-key",prefix:"",shape:d=>Array.isArray(d?.models)},
{id:"replicate",names:providerEnvAliases.replicate,url:"https://api.replicate.com/v1/account",shape:d=>typeof d?.username==="string"||typeof d?.type==="string"},
{id:"heygen",names:providerEnvAliases.heygen,url:"https://api.heygen.com/v2/avatars",header:"X-Api-Key",prefix:"",shape:d=>Array.isArray(d?.data?.avatars)},
{id:"elevenlabs",names:providerEnvAliases.elevenlabs,url:"https://api.elevenlabs.io/v1/user/subscription",header:"xi-api-key",prefix:"",shape:d=>typeof d?.tier==="string"},
{id:"stability",names:providerEnvAliases.stability,url:"https://api.stability.ai/v1/user/balance",shape:d=>typeof d?.credits==="number"&&Number.isFinite(d.credits)},
{id:"kie",names:["KIE_API_KEY"],url:"https://api.kie.ai/api/v1/chat/credit",shape:d=>d?.code===200&&typeof d?.data==="number"&&Number.isFinite(d.data)},
{id:"poyo",names:["POYO_API_KEY"],url:"https://api.poyo.ai/api/user/balance",shape:d=>d?.code===200&&typeof d?.data?.credits_amount==="number"&&Number.isFinite(d.data.credits_amount)},
{id:"minimax",names:providerEnvAliases.minimax},
{id:"fal",names:providerEnvAliases.fal},
{id:"runway",names:providerEnvAliases.runway},
{id:"shotstack",names:providerEnvAliases.shotstack},
{id:"dataforseo",names:providerEnvAliases.dataForSeoLogin},
{id:"higgsfield",names:["HIGGSFIELD_API_KEY"]}
];
export async function checkOrdinaryProviders(env:Record<string,string|undefined>,request:typeof fetch=fetch){
 return Promise.all(probes.map(async p=>{
 const key=p.names.map(n=>env[n]?.trim()).find(v=>v&&!/^(TODO|your_|change_me)/i.test(v));
 const result=(status:string)=>({provider:p.id,status,productionVerified:false});
 if(!key)return result("KEY_NOT_IN_RUNTIME");
 if(!p.url||!p.shape)return result("CONFIGURED_ONLY");
 try{
 const r=await request(p.url,{method:"GET",headers:{Accept:"application/json",[p.header??"Authorization"]:(p.prefix??"Bearer ")+key},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
 if(!r.ok)return result("HTTP_"+r.status);
 const d=await r.json();return result(p.shape(d)?"AUTHENTICATED":"RESPONSE_UNVERIFIED");
 }catch{return result("UNREACHABLE")}
 }));
}
