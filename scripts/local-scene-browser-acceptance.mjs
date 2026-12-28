// Browser acceptance of actual local video decoding, explicit cut and undo.
// Synthetic session only; prohibit external services, paid jobs and uploads.
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {execFileSync} from "node:child_process";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
const origin="http://127.0.0.1:3000",authOrigin="https://fixture.invalid";
const dir=await mkdtemp(join(tmpdir(),"local-scene-test-"));
let browser;
try{
 const file=join(dir,"scene-fixture.webm");
 execFileSync("ffmpeg",["-hide_banner","-loglevel","error","-f","lavfi","-i","color=c=black:s=320x180:r=25:d=6","-f","lavfi","-i","color=c=white:s=320x180:r=25:d=6","-filter_complex","[0:v][1:v]concat=n=2:v=1:a=0[v]","-map","[v]","-c:v","libvpx","-b:v","250k","-threads","1","-y",file]);
 const user={id:"11111111-1111-4111-8111-111111111111",email:"scene-fixture@example.invalid",aud:"authenticated",role:"authenticated",email_confirmed_at:"2026-12-01T00:00:00Z",app_metadata:{},user_metadata:{},created_at:"2026-12-01T00:00:00Z"};
 const now=Math.floor(Date.now()/1000),jwt=Buffer.from('{"alg":"HS256","typ":"JWT"}').toString("base64url")+"."+Buffer.from(JSON.stringify({sub:user.id,aud:"authenticated",exp:now+3600,iat:now,role:"authenticated"})).toString("base64url")+".fixture";
 const session={access_token:jwt,refresh_token:"synthetic-refresh",token_type:"bearer",expires_in:3600,expires_at:now+3600,user};
 browser=await chromium.launch({headless:true});
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const ctx=await browser.newContext({viewport});
  let paidCalls=0,uploads=0;const errors=[];
  await ctx.addInitScript(s=>localStorage.setItem("sb-fixture-auth-token",JSON.stringify(s)),session);
  await ctx.route("**/*",async route=>{
   const u=new URL(route.request().url()),method=route.request().method();
   if(u.origin===authOrigin&&method==="OPTIONS")return route.fulfill({status:204,headers:{"access-control-allow-origin":origin,"access-control-allow-methods":"GET,OPTIONS","access-control-allow-headers":route.request().headers()["access-control-request-headers"]||"authorization,apikey,x-client-info"}});
   if(u.origin===authOrigin&&u.pathname==="/auth/v1/user"&&method==="GET")return route.fulfill({json:user,headers:{"access-control-allow-origin":origin}});
   if(u.pathname.includes("/storage/v1/")&&method!=="GET")uploads++;
   if(u.origin!==origin)return route.abort();
   if(u.pathname.startsWith("/api/")){
    if(method!=="GET"&&/quote|reserve|render|worker|payment|checkout|generate|upscale|upload/i.test(u.pathname))paidCalls++;
    if(u.pathname.includes("/session"))return route.fulfill({json:{user}});
    return route.fulfill({json:{ok:false}});
   }
   return route.continue();
  });
  const page=await ctx.newPage();page.setDefaultTimeout(45000);page.on("pageerror",e=>errors.push(String(e.message).slice(0,200)));
  const res=await page.goto(origin+"/dashboard/studio-video-editor?studioCategory=video_clipping",{waitUntil:"domcontentloaded"});assert.equal(res?.status(),200);
  const upload=page.locator('input[aria-label="Add local video clips"]');await upload.waitFor({state:"attached"});await upload.setInputFiles(file);
  const heading=page.locator(".studio-timeline-heading");await heading.getByText(/1 clips/).waitFor();
  const group=page.locator("details.studio-property-group").filter({has:page.locator("summary").filter({hasText:/Local short clips|Yerel kısa klipler/})});
  await group.locator("summary").click();
  await group.getByRole("button",{name:/Analyze selected section|Seçili bölümü analiz et/}).click();
  const cut=group.getByRole("button",{name:/^(Split at|Şurada böl) /});
  await cut.first().waitFor({state:"visible",timeout:70000});
  const label=await cut.first().innerText();assert.match(label,/6[.]0 s/);
  await cut.first().click();await heading.getByText(/2 clips/).waitFor();
  await page.getByRole("group",{name:"Timeline history"}).getByRole("button",{name:/Undo/}).click();
  await heading.getByText(/1 clips/).waitFor();
  assert.equal(paidCalls,0);assert.equal(uploads,0);assert.deepEqual(errors,[]);
  console.log("PASS actual local video scene split + undo "+JSON.stringify(viewport));
  const staging=await ctx.newPage();staging.on("pageerror",e=>errors.push(String(e.message).slice(0,200)));
  staging.setDefaultTimeout(12000);
  await staging.goto(origin+"/dashboard/real-estate?lang=tr");
  await staging.getByRole("heading",{name:"Mekân Tasarım Stüdyosu"}).waitFor();
  const sample=async color=>({name:"room.png",mimeType:"image/png",buffer:Buffer.from(await staging.evaluate(color=>{
    const c=document.createElement("canvas");c.width=640;c.height=400;const g=c.getContext("2d");g.fillStyle=color;g.fillRect(0,0,640,400);return c.toDataURL().split(",")[1]
  },color),"base64")});
  await staging.getByLabel("Boş mekân fotoğraflarını yükle").setInputFiles(await sample("red"));
  await staging.getByText("Orijinal fotoğrafınız — düzenlenmedi",{exact:true}).waitFor();
  await staging.getByRole("navigation",{name:"Mekân Tasarım Stüdyosu"}).getByRole("button",{name:/Tasarım/}).click();
  await staging.getByText("Elle karşılaştırma ve nesne ekleme",{exact:true}).click();
  await staging.getByLabel("2 · Döşenmiş fotoğraf (isteğe bağlı)").setInputFiles(await sample("blue"));
  await staging.getByText("Karşılaştırmayı indir",{exact:true}).waitFor();
  const comparison=staging.locator("canvas[data-space-compare-canvas]");
  await comparison.waitFor({state:"visible"});
  const pixels=()=>comparison.evaluate(c=>{const g=c.getContext("2d");return {width:c.width,height:c.height,left:[...g.getImageData(Math.floor(c.width*.1),Math.floor(c.height*.1),1,1).data],right:[...g.getImageData(Math.floor(c.width*.9),Math.floor(c.height*.1),1,1).data]}});
  await staging.waitForFunction(()=>{const c=document.querySelector("canvas[data-space-compare-canvas]"),g=c?.getContext("2d");if(!g||!c.width||!c.height)return false;const a=g.getImageData(Math.floor(c.width*.1),Math.floor(c.height*.1),1,1).data,b=g.getImageData(Math.floor(c.width*.9),Math.floor(c.height*.1),1,1).data;return a[0]>240&&a[1]<15&&a[2]<15&&b[2]>240&&b[0]<15&&b[1]<15;}).catch(async e=>{throw Error("Comparison pixels did not match: "+JSON.stringify(await pixels()),{cause:e})});
  await staging.getByRole("button",{name:"Karşılaştır",exact:true}).press("ArrowRight");
  await staging.getByRole("button",{name:/Ultra lüks/i}).click();
  await staging.getByText("Karşılaştırmayı indir",{exact:true}).waitFor({state:"detached"});
  await staging.getByRole("button",{name:/Orta sınıf/}).click();
  await staging.getByText("Karşılaştırmayı indir",{exact:true}).waitFor();
  await staging.getByLabel("Mobilya ekle · şeffaf PNG").setInputFiles(await sample("lime"));
  await staging.getByText("Nesneyi kaldır",{exact:true}).waitFor();
  assert.equal(await staging.getByRole("button",{name:"Dekore edilmiş JPG indir",exact:true}).isEnabled(),false);
  assert.equal(await staging.getByRole("button",{name:"Karşılaştırmayı indir",exact:true}).isEnabled(),false);
  assert.equal(await staging.getByRole("button",{name:"Kredili önce/sonra videosu (yakında)",exact:true}).isEnabled(),false);
  assert.equal(paidCalls,0);assert.equal(uploads,0);assert.deepEqual(errors,[]);
  console.log("PASS local space comparison, tier restore, manual object and commercial delivery guard "+JSON.stringify(viewport));await ctx.close();
 }
}finally{await browser?.close();await rm(dir,{recursive:true,force:true});}

await import("./studio-server-scene-assembly-smoke.mjs");

await import("./studio-full-mask-quality-smoke.mjs");
