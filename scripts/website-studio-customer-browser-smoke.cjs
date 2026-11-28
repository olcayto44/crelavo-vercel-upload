// Real Chromium execution of the normal Studio client with local fixture APIs.
// No production account, network inference, payment or wallet mutation.
const assert=require("node:assert/strict"),http=require("node:http"),{spawn}=require("node:child_process"),{mkdtemp,readFile,rm}=require("node:fs/promises"),{tmpdir}=require("node:os"),{join}=require("node:path"),{load}=require("./studio-agent-test-loader.cjs");
const {studioViewTemplate,studioViewController}=load("src/lib/studio-agent/studio-view.ts");
const {studioConversationClientScript}=load("src/lib/studio-agent/conversation-client.ts");
const {studioCategoryConfiguration}=load("src/app/studio-design-test/category-config.ts");
const A="11111111-1111-4111-8111-111111111111",B="22222222-2222-4222-8222-222222222222",P="33333333-3333-4333-8333-333333333333",hash="a".repeat(64);
const config=studioCategoryConfiguration(),pack=config.categories.find(c=>c.id==="website").packs.find(p=>p.id==="business_website");
assert(pack&&Number.isInteger(pack.credits));
const safeJSON=x=>JSON.stringify(x).replace(/</g,"\\u003c");
const studio=studioViewTemplate.replace("<!--STUDIO_SCRIPT-->",()=>'<script type="application/json" id="studio-config">'+safeJSON(config)+'</script><script>'+studioViewController+';window.__studioB2='+safeJSON({mockAllowed:false,centralWebsiteReady:false,websitePacks:[pack],requirements:{},defaults:{}})+';'+studioConversationClientScript+'</script>');
let ready=false,revise=0,opened=0,foreign=0,unexpected=0;
function project(){return {ok:true,productionId:P,title:"Fixture website",status:ready?"ready":"draft",website:{brief:{brand:"Fixture",brief:"Corporate website",siteType:"corporate",audience:"Clients",style:"Minimal",pages:["Home","About"],features:[],locale:"tr"},messages:[{role:"user",content:"Fixture project memory"},{role:"assistant",content:"Saved planning reply"}],review:{ready:true,blockers:[]},packId:pack.id,credits:pack.credits,planHash:hash,approvedHash:ready?hash:null,missing:[]}}}
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,"http://127.0.0.1"),json=(o,status=200)=>{res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store"});res.end(JSON.stringify(o))},html=s=>{res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});res.end(s)};
 if(u.pathname==="/dashboard/studio/website")return html('<iframe id="studio" sandbox="allow-scripts allow-same-origin allow-downloads allow-modals" style="width:100%;height:95vh;border:0" src="/fixture-studio"></iframe><script>function session(id){document.querySelector("#studio").contentWindow.postMessage({type:"crelavo-studio-session",userId:id,accessToken:id?("fixture-"+id):null},location.origin)}document.querySelector("#studio").onload=()=>session('+safeJSON(A)+')</script>');
 if(u.pathname==="/fixture-studio")return html(studio);
 if(u.pathname==="/dashboard/website-draft")return html('<textarea id="instruction"></textarea><script>const p=new URL(location.href).searchParams.get("projectId");addEventListener("message",e=>{if(e.origin===location.origin&&e.source===parent&&e.data?.type==="crelavo-studio-revision-draft"&&e.data.productionId===p)document.querySelector("#instruction").value=e.data.instruction});parent.postMessage({type:"crelavo-studio-paid-website-ready",productionId:p},location.origin)</script>');
 if(u.pathname==="/favicon.ico"){res.writeHead(204);return res.end()}
 const actor=(req.headers.authorization||"").replace("Bearer fixture-","");
 if(u.pathname==="/api/studio/conversation")return json({ok:true,realEnabled:false,mockAllowed:false,isolatedPreview:false});
 if(u.pathname==="/api/credits/balance")return json({ok:true,available:2000});
 if(u.pathname==="/api/assistant-work"){
  let body="";for await(const part of req)body+=part;const p=JSON.parse(body);
  if(actor!==A){foreign++;return json({ok:false,code:"project_not_found"},404)}
  if(p.action==="revise"){revise++;return json(project())}
  if(p.action==="website_open"&&p.productionId===P){opened++;return json(project())}
 }
 if(u.pathname==="/api/studio/website-preview"&&actor===A&&u.searchParams.get("projectId")===P&&ready)return json({ok:true,state:"ready",projectId:P,title:"Fixture website",editable:true,pages:[{path:"index.html",label:"Home"}],html:"<!doctype html><h1>Fixture preview</h1>"});
 unexpected++;return json({ok:false,code:"unexpected_fixture_request"},404);
});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const profile=await mkdtemp(join(tmpdir(),"crelavo-studio-browser-"));let chrome,ws;
 async function until(fn,label,timeout=30000){const end=Date.now()+timeout;while(Date.now()<end){try{const v=await fn();if(v)return v;}catch{}await sleep(100)}throw Error("Timeout: "+label)}
 try{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
  chrome=spawn("google-chrome",["--headless=new","--disable-gpu","--no-first-run","--disable-background-networking","--remote-debugging-address=127.0.0.1","--remote-debugging-port=0","--user-data-dir="+profile,"about:blank"],{stdio:"ignore"});
  const port=await until(async()=>{const p=(await readFile(join(profile,"DevToolsActivePort"),"utf8")).split("\n")[0];return /^\d{1,5}$/.test(p)?p:null},"Chrome port",45000);
  const page=await until(async()=> (await (await fetch("http://127.0.0.1:"+port+"/json/list")).json()).find(p=>p.type==="page"),"Chrome page");
  ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.addEventListener("open",r,{once:true});ws.addEventListener("error",j,{once:true})});
  let serial=0;const pending=new Map();ws.addEventListener("message",e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}});
  const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++serial;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));setTimeout(()=>{if(pending.delete(id))reject(Error("CDP timeout"))},15000).unref()});
  const ev=async expression=>{const v=await cdp("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(v.exceptionDetails)throw Error("Browser evaluation failed");return v.result.value};
  const doc="document.querySelector('#studio')?.contentDocument";
  const wait=(expression,label)=>until(()=>ev(expression),label);
  await cdp("Page.enable");await cdp("Network.enable");await cdp("Network.setBlockedURLs",{urls:["https://*","http://localhost/*"]});
  await cdp("Page.navigate",{url:origin+"/dashboard/studio/website"});
  await wait(doc+"?.querySelector('#prompt')?.disabled===false","signed-in composer");
  await ev("(()=>{const d="+doc+";d.querySelector('#prompt').value='Fixture project memory';d.querySelector('#send').click();return true})()");
  await wait(doc+"?.querySelector('#messages')?.innerText.includes('Saved planning reply')","server draft displayed");
  assert.equal(revise,1);assert.equal(await ev("localStorage.getItem("+safeJSON("crelavo-website-active:"+A)+")"),P);
  await ev("session("+safeJSON(B)+");true");
  await wait(doc+"?.querySelector('#prompt')?.disabled===false && !"+doc+"?.querySelector('#messages')?.innerText.includes('Saved planning reply')","second account isolated");
  assert.equal(foreign,0);
  ready=true;
  await cdp("Page.reload");
  await wait(doc+"?.querySelector('#website-frame')?.contentDocument===null && "+doc+"?.querySelector('.canvas')?.dataset.state==='ready' || "+doc+"?.querySelector('.canvas')?.dataset.state==='ready'","restored ready Canvas");
  assert(opened>=1);assert.equal(revise,1);
  assert(await ev(doc+"?.querySelector('#messages')?.innerText.includes('Saved planning reply')"));
  await ev("(()=>{const d="+doc+";d.querySelector('#prompt').value='Change heading';d.querySelector('#send').click();return true})()");
  await wait(doc+"?.querySelector('#studio-website-editor-frame')?.contentDocument?.querySelector('#instruction')?.value==='Change heading'","revision text received by editor");
  assert.equal(revise,1,"must not create a second production");assert.equal(foreign,0);assert.equal(unexpected,0);
  console.log("PASS Website customer Studio Chromium fixture: account-scoped restore, Canvas and chat coexist, revision draft handoff without production or debit");
 }finally{ws?.close();chrome?.kill("SIGTERM");server.close();await sleep(300);await rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{})}
})().catch(e=>{console.error(e);process.exitCode=1});
