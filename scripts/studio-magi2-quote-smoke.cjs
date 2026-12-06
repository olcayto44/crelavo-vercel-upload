const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const ts=require('typescript');const vm=require('node:vm');
let auth=true, tariff=true, balance=1000, reserved=200, reads=[];
const user='10101010-1010-4010-8010-101010101010';
const fakeDb={auth:{getUser:async()=>({data:{user:auth?{id:user,email_confirmed_at:'2026-12-01'}:null},error:null})},from(table){reads.push(table);assert(['credit_balances','studio_video_live_tariffs'].includes(table));return {select(){return this},eq(){return this},async maybeSingle(){return {error:null,data:table==='credit_balances'?{balance,reserved}:{enabled:tariff,version:'magi2-customer-v1',pack_id:'controlled_1080p_video_test',credits:600,max_micro_usd:320000}}}}}};
const cache=new Map();
function load(file){
 file=path.resolve(file);if(cache.has(file))return cache.get(file);
 const module={exports:{}};cache.set(file,module.exports);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 const localRequire=id=>{
  if(id==='@/lib/studio-agent/magi2-runtime-readiness')return {magi2RuntimeReady:async()=>false};
  if(id==='@/lib/supabase')return {bearerTokenFromRequest:r=>r.headers.get('authorization')?.replace(/^Bearer /,'')||'',supabaseAdmin:()=>fakeDb};
  if(id==='@/lib/security')return {rateLimit:()=>({allowed:true}),rateLimitResponse:()=>new Response(null,{status:429})};
  if(id.startsWith('@/')||id.startsWith('.')){const target=id.startsWith('@/')?path.join('src',id.slice(2)):path.resolve(path.dirname(file),id);return load(target.endsWith('.ts')?target:target+'.ts')}
  return require(id);
 };
 vm.runInThisContext('(function(require,module,exports){'+code+'\n})',{filename:file})(localRequire,module,module.exports);cache.set(file,module.exports);return module.exports;
}
const {POST}=load('src/app/api/studio/video-quote/route.ts');
const payload={modelId:'magi-2',packId:'controlled_1080p_video_test',duration:4,aspect:'9:16',prompt:'Test product showcase'};
async function call(body=payload,origin='https://www.crelavo.com',token='fake'){const r=await POST(new Request('https://www.crelavo.com/api/studio/video-quote',{method:'POST',headers:{origin,authorization:token?'Bearer '+token:'','content-type':'application/json'},body:JSON.stringify(body)}));return {status:r.status,body:await r.json()}}
(async()=>{
 let r=await call();assert.equal(r.status,200);assert.equal(r.body.packageCredits,600);assert.equal(r.body.creditCheck.ok,true);assert.equal(r.body.dispatchEnabled,false);assert.equal(r.body.productionStarted,false);assert.equal(r.body.spend,false);assert.match(r.body.planHash,/^[a-f0-9]{64}$/);
 balance=500;r=await call();assert.equal(r.body.creditCheck.shortfall,300);assert.equal(r.body.spend,false);
 tariff=false;r=await call();assert.equal(r.status,503);tariff=true;
 r=await call({...payload,duration:5});assert.equal(r.status,400);
 r=await call({...payload,credits:1});assert.equal(r.status,400);
 r=await call(payload,'https://other.example');assert.equal(r.status,403);
 r=await call(payload,'https://www.crelavo.com','');assert.equal(r.status,401);
 auth=false;r=await call();assert.equal(r.status,401);auth=true;
 balance=100;reserved=200;r=await call();assert.equal(r.status,503);
 assert(reads.length>0);const client=fs.readFileSync('src/lib/studio-agent/conversation-client.ts','utf8');const start=client.indexOf('String.raw`')+'String.raw`'.length;new vm.Script(client.slice(start,client.lastIndexOf('`;')));assert.match(client,/\/api\/studio\/video-quote/);
 console.log('MAGI-2 quote: valid tariff, insufficient credits, no-debit, invalid input, auth and cross-origin guards passed (mock DB only)');
})().catch(e=>{console.error(e);process.exitCode=1});
