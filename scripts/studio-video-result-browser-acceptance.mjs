// Real Chromium, actual repository editor and result import; synthetic HTTP fixture.
// Never connect this test to a cloud database, provider or payment API.
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {execFileSync} from "node:child_process";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash} from "node:crypto";
const origin="http://127.0.0.1:4177",owner="7e89fa4c-2017-4d03-a71a-3a00a6260001",project="7e89fa4c-2017-4d03-a71a-3a00a6260002",storage="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const dir=await mkdtemp(join(tmpdir(),"studio-video-browser-"));
let browser;
try{
 const f=join(dir,"clip.mp4");
 execFileSync("ffmpeg",["-hide_banner","-loglevel","error","-f","lavfi","-i","color=c=blue:s=720x1280:r=20:d=4.2","-f","lavfi","-i","sine=frequency=440:sample_rate=44100:duration=4.2","-t","4.2","-c:v","libx264","-threads","1","-pix_fmt","yuv420p","-c:a","aac","-movflags","+faststart","-y",f]);
 const video=await readFile(f),caption=Buffer.from("1\n00:00:00,100 --> 00:00:01,500\nFirst sentence\n\n2\n00:00:01,600 --> 00:00:03,900\nSecond sentence\n");
 const entries=[],bodies=new Map();
 for(let i=0;i<2;i++)for(const [kind,mime,data,ext] of [["video","video/mp4",video,"mp4"],["srt","text/plain",caption,"srt"]]){
  const id="semantic-"+i+"-"+kind,bucket="studio-private",objectPath=owner+"/"+project+"/semantic-acceptance/"+id+"."+ext;
  const item={id,label:"AI selected clip "+(i+1)+(kind==="srt"?" subtitles":""),bucket,objectPath,sha256:createHash("sha256").update(data).digest("hex"),bytes:data.length,mime,durationMs:4200,pairId:"semantic-"+i,reviewRequired:true};
  entries.push(item);bodies.set("/storage/v1/object/sign/"+bucket+"/"+objectPath,{data,mime});
 }
 const user={id:owner,email:"fixture@example.invalid",aud:"authenticated",role:"authenticated",email_confirmed_at:"2026-12-06T00:00:00Z",app_metadata:{},user_metadata:{},created_at:"2026-12-06T00:00:00Z"};
 const now=Math.floor(Date.now()/1000),jwt=Buffer.from('{"alg":"HS256","typ":"JWT"}').toString("base64url")+"."+Buffer.from(JSON.stringify({sub:owner,aud:"authenticated",exp:now+3600,iat:now,role:"authenticated"})).toString("base64url")+".fixture";
 const session={access_token:jwt,refresh_token:"synthetic-refresh-token",token_type:"bearer",expires_in:3600,expires_at:now+3600,user};
 // Use the installed Google Chrome (Chromium engine with proprietary H.264/AAC codecs).
 // Playwright's bundled open-source Chromium cannot decode the actual MP4 fixture.
 browser=await chromium.launch({channel:"chrome",headless:true});
 const codecPage=await browser.newPage();
 try{
   const support=await codecPage.evaluate(()=>({video:document.createElement("video").canPlayType('video/mp4; codecs="avc1.640028"'),audio:document.createElement("audio").canPlayType('audio/mp4; codecs="mp4a.40.2"')}));
   assert(support.video&&support.audio,"Google Chrome runner must support H.264/AAC MP4: "+JSON.stringify(support));
   console.log("MP4_CODEC_SUPPORT "+JSON.stringify(support));
 }finally{await codecPage.close();}
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const ctx=await browser.newContext({viewport,acceptDownloads:true});
  let resultCalls=0,paidCalls=0,mediaCalls=0;
  const browserErrors=[],failedRequests=[];

  await ctx.addInitScript(({session})=>{localStorage.setItem("sb-bwzxdxqgrgbsvndinmrv-auth-token",JSON.stringify(session));localStorage.setItem("sb-127-auth-token",JSON.stringify(session));}, {session});
  await ctx.route("**/*",async route=>{
   const u=new URL(route.request().url()),method=route.request().method();
   if(u.origin===storage&&method==="OPTIONS")return route.fulfill({status:204,headers:{"access-control-allow-origin":origin,"access-control-allow-methods":"GET,OPTIONS","access-control-allow-headers":route.request().headers()["access-control-request-headers"]||"authorization,apikey,x-client-info,content-type"}});
   if(u.origin===storage&&u.pathname==="/auth/v1/user"&&method==="GET")return route.fulfill({json:user,headers:{"access-control-allow-origin":origin}});
   if(u.origin===storage&&bodies.has(u.pathname)&&u.searchParams.get("token")==="fixture") {mediaCalls++;const v=bodies.get(u.pathname);return route.fulfill({status:200,body:v.data,contentType:v.mime,headers:{"access-control-allow-origin":origin}});}
   if(u.origin===storage&&method==="OPTIONS")return route.fulfill({status:204,headers:{"access-control-allow-origin":origin,"access-control-allow-methods":"GET,OPTIONS","access-control-allow-headers":"authorization,apikey,x-client-info,content-type"}});
   if(u.origin!==origin)return route.abort();
   if(u.pathname==="/api/studio/video-edit-results"&&method==="GET"){resultCalls++;const id=u.searchParams.get("id"),p=u.searchParams.get("project");if(p!==project)return route.fulfill({status:404,json:{ok:false}});const item=entries.find(x=>x.id===id);return route.fulfill({json:id?{ok:true,projectId:project,item,url:storage+"/storage/v1/object/sign/"+item.bucket+"/"+item.objectPath+"?token=fixture",expiresIn:60,dispatchEnabled:false}:{ok:true,projectId:project,items:entries,dispatchEnabled:false,isolated:true}});}
   if(u.pathname.startsWith("/auth/v1/")){if(method==="OPTIONS")return route.fulfill({status:204});if(u.pathname.endsWith("/user"))return route.fulfill({json:user});return route.fulfill({status:400,json:{error:"fixture blocked"}});}
   if(u.pathname.startsWith("/api/")){if(/quote|reserve|render-jobs|worker|checkout|payment/.test(u.pathname)&&method!=="GET")paidCalls++;return route.fulfill({status:200,json:{ok:false,user:null}});}
   return route.continue();
  });
  const page=await ctx.newPage();page.setDefaultTimeout(60000);page.on("dialog",d=>d.accept());
  page.on("pageerror",e=>browserErrors.push(String(e).slice(0,300)));
  page.on("requestfailed",req=>{const u=new URL(req.url());if(u.origin===origin||u.origin===storage)failedRequests.push({path:u.pathname,error:req.failure()?.errorText});});
  const url=origin+"/studio-video-result-browser-fixture?embedded=1&studioCategory=video_clipping&studioDraftId="+project;
  const res=await page.goto(url,{waitUntil:"domcontentloaded"});assert.equal(res?.status(),200);
  // The project controls live inside a closed native details disclosure.
  // Wait for a real authenticated, enabled control (even while hidden), then open it as a customer would.
  const projectMenu=page.locator(".studio-workspace-header details").filter({has:page.locator("summary").filter({hasText:/Save \/ reopen project|Projeyi kaydet \/ aç/})});
  const reopenCloud=projectMenu.locator("button").filter({hasText:/Reopen cloud timeline|Bulut projesini aç/});
  await reopenCloud.and(page.locator("button:enabled")).waitFor({state:"attached"});
  await projectMenu.locator("summary").click();
  await projectMenu.getByRole("button",{name:/My cloud projects|Bulut projelerim/}).waitFor({state:"visible"});
  await projectMenu.locator("summary").click();
  const transition=page.getByRole("group",{name:"Inspector panels"}).getByRole("button",{name:/^(Effects|Efektler)$/});
  await transition.click();
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('[aria-label="Inspector panels"] button')).some(b=>/Effects|Efektler/.test(b.textContent||"")&&b.getAttribute("aria-pressed")==="true"));
  const load=page.getByRole("button",{name:/Load verified results|Doğrulanmış sonuçları getir/});try{await load.waitFor({state:"visible"});}catch(e){console.log("FIXTURE_STATE "+JSON.stringify(await page.evaluate(()=>({panelPresent:document.body.textContent.includes("Verified AI results"),query:location.search,scopeButtons:Array.from(document.querySelectorAll("button")).filter(b=>/Reopen cloud timeline|My cloud projects|Effects/.test(b.textContent||"")).map(b=>({label:b.textContent,disabled:b.disabled,pressed:b.getAttribute("aria-pressed")})),storedSession:!!localStorage.getItem("sb-bwzxdxqgrgbsvndinmrv-auth-token"),visibleButtons:Array.from(document.querySelectorAll("button")).filter(b=>b.getBoundingClientRect().width>0).map(b=>b.textContent?.trim()).filter(Boolean).slice(0,60)}))));throw e;}await load.click();
  const both=page.getByRole("button",{name:/Import both AI clips and captions|İki AI klibi ve altyazılarını birlikte ekle/});await both.click();
  // Read the library's terminal status, including actual import errors, rather than hiding failures behind a generic timeout.
  const library=page.locator(".studio-setting-card").filter({has:page.getByRole("button",{name:/Load verified results|Doğrulanmış sonuçları getir/})});
  const success=/Verified result added and saved to the local recovery copy|Doğrulanmış sonuç eklendi ve yerel kurtarma kopyasına kaydedildi/;
  try{
    await library.getByRole("status").filter({hasNotText:/Library updated|Sonuç kitaplığı yenilendi/}).waitFor({state:"visible"});
    const status=await library.getByRole("status").innerText();
    assert.match(status,success);
  }catch(e){
    console.log("IMPORT_DIAGNOSTICS "+JSON.stringify({viewport,resultCalls,mediaCalls,paidCalls,browserErrors:browserErrors.slice(-8),failedRequests:failedRequests.slice(-12),libraryText:await library.innerText().catch(()=>"unmounted"),workspaceStatus:await page.locator(".studio-workspace-status").allTextContents(),codec:await page.evaluate(()=>document.createElement("video").canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"'))}));
    throw e;
  }
  const timeline=page.locator(".studio-timeline-heading");await timeline.getByText(/2 clips|2 klip/).waitFor();
  const snapshot=()=>page.evaluate(async({owner,project})=>await new Promise((resolve,reject)=>{const req=indexedDB.open("crelavo-studio-local-video-project-v1",1);req.onerror=()=>reject(Error("idb"));req.onsuccess=()=>{const db=req.result,tx=db.transaction("projects","readonly"),r=tx.objectStore("projects").get(owner+":studio-edit:video_clipping:"+project+":recovery");r.onsuccess=()=>{const p=r.result;db.close();resolve(p?{clips:p.clips.length,cues:p.captionCues,ratio:p.ratio,bytes:p.clips.map(c=>c.file.size)}:null)};r.onerror=()=>reject(Error("idb read"));}}),{owner,project});
  const saved=await snapshot();assert.equal(saved.clips,2);assert.equal(saved.cues.length,4);assert.equal(saved.ratio,"9:16");assert(Math.abs(saved.cues[2].start-4.3)<.15);assert(saved.bytes.every(n=>n===video.length));
  await page.reload({waitUntil:"domcontentloaded"});
  await reopenCloud.and(page.locator("button:enabled")).waitFor({state:"attached"});
  await projectMenu.locator("summary").click();
  await projectMenu.getByRole("button",{name:/Recover auto-saved timeline|Otomatik kaydı geri yükle/}).click();
  await projectMenu.locator("summary").click();
  await page.locator(".studio-timeline-heading").getByText(/2 clips|2 klip/).waitFor();
  const recovered=await snapshot();assert.deepEqual(recovered,saved);
  assert(resultCalls>=5);assert.equal(paidCalls,0);
  console.log("PASS actual Chromium editor paired MP4/SRT import, cue offsets, IndexedDB recovery and reload at "+viewport.width+"x"+viewport.height+"; fixture HTTP only");
  await ctx.close();
 }
}finally{await browser?.close();await rm(dir,{recursive:true,force:true});}
