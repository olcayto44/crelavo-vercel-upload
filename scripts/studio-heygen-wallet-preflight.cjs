"use strict";
// Read-only isolated account and stock identity proof. No account identifiers,
// balance values, voice IDs or raw provider responses in the build logs.
const assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",branch="feat/studio-live-video-settings-20261129";
const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,160}$/.test(x);
const sha=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
async function read(r){const rd=r.body?.getReader();if(!rd)throw Error("response");let n=0,parts=[];try{for(;;){const x=await rd.read();if(x.done)break;n+=x.value.length;if(n>4000000)throw Error("size");parts.push(Buffer.from(x.value));}}finally{await rd.cancel().catch(()=>{});rd.releaseLock();}return JSON.parse(Buffer.concat(parts,n).toString("utf8"));}
function walletState(raw){
 const a=raw?.data,w=a?.wallet;
 if(a?.billing_type!=="wallet"||w?.currency!=="usd"||typeof w.remaining_balance!=="number"||!Number.isFinite(w.remaining_balance)||w.remaining_balance<0)return "wallet_unverified";
 if(w.auto_reload?.enabled===true)return "automatic_reload_enabled";
 if(w.auto_reload?.enabled!==false)return "automatic_reload_not_confirmed_off";
 return w.remaining_balance>=1?"prepaid_available":"prepaid_insufficient";
}
function chooseIdentity(looks,voices){
 if(!Array.isArray(looks?.data)||!Array.isArray(voices?.data))return null;
 const candidates=voices.data.filter(x=>x&&id(x.id??x.voice_id)&&(!x.type||x.type==="public")&&(!x.ownership||x.ownership==="public")&&(!x.status||String(x.status).toLowerCase()==="active"));
 const list=looks.data.filter(x=>x&&id(x.id)&&x.avatar_type==="photo_avatar"&&x.status==="completed"&&(!x.ownership||x.ownership==="public")&&Array.isArray(x.supported_api_engines)&&x.supported_api_engines.includes("avatar_iii"));
 if(!list.length||!candidates.length)return null;
 const x=list.find(l=>candidates.some(v=>(v.id??v.voice_id)===l.default_voice_id))||list[0];
 const v=candidates.find(v=>(v.id??v.voice_id)===x.default_voice_id)||candidates.find(v=>["en","english","en-us","en-gb"].includes(String(v.language).toLowerCase()))||candidates[0];
 return {lookId:x.id,voiceId:v.id??v.voice_id,engine:"avatar_iii",avatarType:"photo_avatar",defaultVoiceMatched:(v.id??v.voice_id)===x.default_voice_id};
}
async function probe(e,send=fetch){
 const base={paidDispatch:false,customerCreditsChanged:false,actualCostVerified:false,providerCapVerified:false};
 if(e.VERCEL_ENV!=="preview"||e.VERCEL_GIT_COMMIT_REF!==branch||e.STUDIO_AGENT_ISOLATED_PREVIEW!=="true"||e.STUDIO_AGENT_TEST_DATABASE_URL!==origin||e.STUDIO_HEYGEN_WALLET_READONLY!=="1")return {state:"disabled",...base};
 const key=e.HEYGEN_API_KEY||e.HEYGEN_KEY;if(!key)return {state:"key_missing",...base};
 const get=async path=>{const r=await send("https://api.heygen.com"+path,{method:"GET",headers:{"X-Api-Key":key,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(15000),cache:"no-store"});if(!r.ok){await r.body?.cancel();throw Error("http_"+r.status);}return read(r);};
 try{
 const account=await get("/v3/users/me"),wallet=walletState(account);
 const [looks,voices]=await Promise.all([get("/v3/avatars/looks?ownership=public&avatar_type=photo_avatar&limit=50"),get("/v3/voices?type=public&limit=50")]);
 // Public voice catalogue pagination: bounded and exact token, no private lookup.
 const all=Array.isArray(voices?.data)?[...voices.data]:[];
 let page=voices,chosen=chooseIdentity(looks,{data:all});
 const seen=new Set();
 for(let i=0;i<8&&!chosen;i++){
  const token=page?.next_token??page?.pagination?.next_token;
  if(typeof token!=="string"||!token||token.length>1024||seen.has(token))break;
  seen.add(token);page=await get("/v3/voices?type=public&limit=50&token="+encodeURIComponent(token));
  if(!Array.isArray(page?.data))break;all.push(...page.data);chosen=chooseIdentity(looks,{data:all});
 }
 return {state:"checked",wallet,stockIdentity:chosen?"catalogue_candidate":"pair_not_verified",defaultVoiceMatched:chosen?.defaultVoiceMatched??null,renderCompatibilityVerified:false,lookCount:Array.isArray(looks?.data)?looks.data.length:0,voiceCount:all.length,avatarIIICompatible:Array.isArray(looks?.data)?looks.data.filter(x=>x?.status==="completed"&&x?.supported_api_engines?.includes?.("avatar_iii")).length:0,identityEvidence:chosen?sha(chosen):null,walletAutoReloadFieldPresent:typeof account?.data?.wallet?.auto_reload?.enabled==="boolean",walletAutoReloadObjectPresent:!!account?.data?.wallet?.auto_reload&&typeof account.data.wallet.auto_reload==="object",walletFieldNames:Object.keys(account?.data?.wallet??{}).filter(k=>/^[a-z_]{1,40}$/.test(k)).slice(0,20),autoReloadFieldNames:Object.keys(account?.data?.wallet?.auto_reload??{}).filter(k=>/^[a-z_]{1,40}$/.test(k)).slice(0,10),...base};
 }catch{return {state:"read_unverified",...base};}
}
async function test(){
 const account={data:{billing_type:"wallet",wallet:{currency:"usd",remaining_balance:2,auto_reload:{enabled:false}}}},looks={data:[{id:"look",avatar_type:"photo_avatar",status:"completed",default_voice_id:"voice",supported_api_engines:["avatar_iii"]}]},voices={data:[{id:"voice",type:"public"}]};
 assert.equal(walletState(account),"prepaid_available");assert.equal(walletState({data:{...account.data,wallet:{...account.data.wallet,auto_reload:{enabled:true}}}}),"automatic_reload_enabled");
 assert.equal(walletState({data:{...account.data,wallet:{...account.data.wallet,remaining_balance:0}}}),"prepaid_insufficient");
 assert.equal(chooseIdentity(looks,{data:[{id:"voice",type:"private"}]}),null);assert.equal(chooseIdentity({data:[{...looks.data[0],supported_api_engines:["avatar_iv"]}]},voices),null);assert(chooseIdentity(looks,voices));assert.equal(chooseIdentity(looks,{data:[{id:"alternate",type:"public",status:"ACTIVE",language:"en"}]}).defaultVoiceMatched,false);assert.equal(chooseIdentity(looks,{data:[{id:"alternate",type:"public",status:"PENDING"}]}),null);
 const e={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:branch,STUDIO_AGENT_ISOLATED_PREVIEW:"true",STUDIO_AGENT_TEST_DATABASE_URL:origin,STUDIO_HEYGEN_WALLET_READONLY:"1",HEYGEN_API_KEY:"fixture"};let calls=0;
 const send=async(u,o)=>{calls++;assert.equal(o.method,"GET");assert.equal(o.redirect,"error");return Response.json(u.endsWith("/users/me")?account:u.includes("/avatars/")?looks:voices)};
 assert.equal((await probe({...e,VERCEL_ENV:"production"},send)).state,"disabled");assert.equal(calls,0);const out=await probe(e,send);assert.equal(out.stockIdentity,"catalogue_candidate");assert.equal(out.renderCompatibilityVerified,false);assert.equal(out.wallet,"prepaid_available");assert.equal(calls,3);assert.equal(out.paidDispatch,false);
 console.log("PASS HeyGen wallet and stock identity preflight, no dispatch");
}
if(require.main===module)(async()=>{await test();if(process.argv.includes("--check"))console.log("HEYGEN_WALLET_PREFLIGHT "+JSON.stringify(await probe(process.env)));})().catch(()=>{console.error("HeyGen preflight failed");process.exitCode=1;});
module.exports={walletState,chooseIdentity,probe};
